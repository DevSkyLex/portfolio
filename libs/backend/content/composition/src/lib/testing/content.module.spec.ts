import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import type { Server } from 'node:http';
import { AdminAuthModule } from '@vfortin/backend-auth';
import { ObservabilityModule } from '@vfortin/backend-observability';
import {
  type ContentDatabaseHandle,
  DrizzlePublicationRepository,
  DrizzleProfileRepository,
  DrizzleSiteTextsUnitOfWork,
  migrateContentDatabase,
  seedContent,
} from '@vfortin/content-adapters-out';
import {
  GetPublishedContent,
  MEDIA_GRACE_MS,
  PurgeMedia,
  ReviseProfile,
  type PublishedContent,
} from '@vfortin/content-application';
import type { Profile } from '@vfortin/content-domain';
import { type JWK, SignJWT, exportJWK, generateKeyPair } from 'jose';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';
import request from 'supertest';
import { ContentModule } from '@internal/content-composition/lib/content.module';
import { configureContentHttp } from '@internal/content-composition/lib/http/content-http/content-http';

/**
 * Constant MIGRATIONS
 *
 * @description
 * Absolute path to the content-service migration folder used to prepare the in-memory database.
 */
const MIGRATIONS: string = fileURLToPath(
  new URL('../../../../../../../apps/content-service/migrations', import.meta.url),
);

/**
 * Interface AdminProject
 *
 * @description
 * Fields of an administrator project response read by these tests (composition cannot import the
 * contracts; the HTTP adapter specs check them).
 */
interface AdminProject {
  readonly id: string;
  readonly slug: string;
  readonly version: number;
  readonly position: number;
  readonly title: { readonly fr: string; readonly en?: string };
  readonly missing: readonly string[];
  readonly media: readonly Media[];
  readonly cover: unknown;
  readonly seo: {
    readonly title: { readonly fr?: string; readonly en?: string };
    readonly description: { readonly fr?: string; readonly en?: string };
    readonly keywords: { readonly fr: readonly string[]; readonly en?: readonly string[] };
  };
}

/**
 * Interface Media
 *
 * @description
 * Media response read by these tests.
 */
interface Media {
  readonly id: string;
  readonly src: string;
  readonly width: number;
  readonly height: number;
}

/**
 * Function solidPng
 *
 * @description
 * Encodes a plain blue RGB PNG without an image library (sharp stays confined to the adapters).
 *
 * @param {number} width - Width in pixels.
 * @param {number} height - Height in pixels.
 * @returns {Buffer} PNG file.
 */
function solidPng(width: number, height: number): Buffer {
  const chunk = (type: string, data: Buffer): Buffer => {
    const body: Buffer = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const framed: Buffer = Buffer.alloc(body.length + 8);
    framed.writeUInt32BE(data.length, 0);
    body.copy(framed, 4);
    framed.writeUInt32BE(crc32(body), body.length + 4);
    return framed;
  };
  const header: Buffer = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  // Each row: filter byte 0, then RGB pixels.
  const row: Buffer = Buffer.alloc(1 + width * 3);
  for (let x: number = 0; x < width; x++) row.set([10, 80, 160], 1 + x * 3);
  const pixels: Buffer = Buffer.concat(Array.from({ length: height }, (): Buffer => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(pixels)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * Constant ISSUER
 *
 * @description
 * Issuer configured for the signed administrator token used by protected-route checks.
 */
const ISSUER: string = 'https://exemple.fr/api/auth';

describe('ContentModule', (): void => {
  let app: INestApplication<Server>;
  let adminToken: string;
  let mediaDirectory: string;
  const clock: { current: Date; now(): Date } = {
    current: new Date('2026-11-02T10:00:00Z'),
    now(): Date {
      return this.current;
    },
  };

  beforeAll(async (): Promise<void> => {
    mediaDirectory = mkdtempSync(join(tmpdir(), 'content-module-media-'));
    const { publicKey, privateKey } = await generateKeyPair('EdDSA', { crv: 'Ed25519' });
    const jwk: JWK = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'EdDSA' };
    adminToken = await new SignJWT({ role: 'admin', sid: 'f1' })
      .setProtectedHeader({ alg: 'EdDSA', kid: 'k1', typ: 'at+jwt' })
      .setSubject('a1')
      .setIssuer(ISSUER)
      .setAudience('portfolio-admin')
      .setIssuedAt()
      .setNotBefore(new Date())
      .setJti('j1')
      .setExpirationTime('5m')
      .sign(privateKey);
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [
        ObservabilityModule.forRoot({ service: 'content-test', level: 'silent', pretty: false }),
        AdminAuthModule.forRoot({ issuer: ISSUER, jwks: { keys: [jwk] } }),
        ContentModule.register({
          databaseUrl: 'pglite:memory',
          workers: false,
          mediaDirectory,
          clock,
          prepare: async (database: ContentDatabaseHandle): Promise<void> => {
            await migrateContentDatabase(database, MIGRATIONS);
            await seedContent(database.db);
          },
        }),
      ],
    }).compile();
    const express: NestExpressApplication = moduleRef.createNestApplication<NestExpressApplication>(
      {
        bodyParser: false,
      },
    );
    configureContentHttp(express, { mediaDirectory, serveMedia: true });
    app = express as unknown as INestApplication<Server>;
    app.setGlobalPrefix('api', { exclude: ['health/live', 'health/ready'] });
    await app.init();
  });

  afterAll(async (): Promise<void> => {
    await app.close();
    rmSync(mediaDirectory, { recursive: true, force: true });
  });

  it('releases a legacy frozen batch before the service starts reading public content', async (): Promise<void> => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [
        ObservabilityModule.forRoot({ service: 'content-test', level: 'silent', pretty: false }),
        AdminAuthModule.forRoot({ issuer: ISSUER, jwks: { keys: [] } }),
        ContentModule.register({
          databaseUrl: 'pglite:memory',
          workers: false,
          mediaDirectory,
          clock,
          prepare: async (database: ContentDatabaseHandle): Promise<void> => {
            await migrateContentDatabase(database, MIGRATIONS);
            await seedContent(database.db);
            const publication: DrizzlePublicationRepository = new DrizzlePublicationRepository(
              database.db,
            );
            await publication.start((await publication.status()).version);
            const profile: Profile = await new DrizzleProfileRepository(database.db).load();
            await new ReviseProfile(new DrizzleSiteTextsUnitOfWork(database.db), clock).execute(
              profile.version,
              {
                heroIntro: { fr: 'Nouvelle introduction', en: 'New introduction' },
                aboutStatement: profile.aboutStatement.toProps(),
                aboutLead: profile.aboutLead.toProps(),
                facts: [],
                links: [],
              },
            );
          },
        }),
      ],
    }).compile();
    try {
      const content: PublishedContent = await moduleRef
        .get<GetPublishedContent>(GetPublishedContent)
        .execute();
      expect(content.profile.heroIntro.fr).toBe('Nouvelle introduction');
      expect(content.revision).toBe(2);
    } finally {
      await moduleRef.close();
    }
  });

  it('serves the French snapshot matching the contract', async (): Promise<void> => {
    const response: request.Response = await request(app.getHttpServer())
      .get('/api/content/snapshot?locale=fr')
      .set('x-request-id', 'test-1234abcd');
    expect(response.status).toBe(200);
    expect(response.headers['x-request-id']).toBe('test-1234abcd');

    // Contract conformity is checked by the presenter (adapters-in) before sending.
    expect(response.body.locale).toBe('fr');
    expect(response.body.projects.map((p: { slug: string }): string => p.slug)).toEqual([
      'library-trails',
      'workshop-calendar',
      'neighborhood-atlas',
      'accessibility-notebook',
    ]);
    expect(response.body.projects[0].article.content[0]).toEqual({
      type: 'heading',
      attrs: { level: 2 },
      content: [{ type: 'text', text: 'Scénario fictif' }],
    });
    expect(response.body.projects[0].cover).toBeNull();
  });

  it('serves the English snapshot', async (): Promise<void> => {
    const response: request.Response = await request(app.getHttpServer()).get(
      '/api/content/snapshot?locale=en',
    );
    expect(response.status).toBe(200);
    expect(response.body.locale).toBe('en');
    expect(response.body.skills[0].domain).toBe('Interfaces');
    expect(response.body.projects[0].article.content[0].content[0].text).toBe('Fictional scenario');
  });

  it('rejects an unknown locale as problem+json', async (): Promise<void> => {
    const response: request.Response = await request(app.getHttpServer()).get(
      '/api/content/snapshot?locale=de',
    );
    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toContain('application/problem+json');
    expect(response.body.code).toBe('request.invalid');
    expect(response.body.errors[0].field).toBe('locale');
  });

  it('exposes the database readiness', async (): Promise<void> => {
    const response: request.Response = await request(app.getHttpServer()).get('/health/ready');
    expect(response.status).toBe(200);
    expect(response.body.info.database.status).toBe('up');
  });

  describe('administration', (): void => {
    const admin = (): ReturnType<typeof request> => request(app.getHttpServer());
    const auth: { authorization: string } = { authorization: '' };
    beforeAll((): void => {
      auth.authorization = `Bearer ${adminToken}`;
    });

    it('requires an administrator token', async (): Promise<void> => {
      expect((await admin().get('/api/content/admin/projects')).status).toBe(401);
    });

    it('lists every seeded project, complete and matching the contract', async (): Promise<void> => {
      const response: request.Response = await admin().get('/api/content/admin/projects').set(auth);
      expect(response.status).toBe(200);
      expect(response.body.totalItems).toBe(4);
      for (const member of response.body.member) {
        expect(member).toMatchObject({
          version: 1,
          missing: [],
          media: [],
          cover: null,
        });
      }
      expect(response.body.member[0].slug).toBe('library-trails');
    });

    it('requires If-Match, then rejects a stale version', async (): Promise<void> => {
      const path: string = '/api/content/admin/projects/project-library-trails/unpublish';
      expect((await admin().post(path).set(auth)).status).toBe(428);
      expect((await admin().post(path).set(auth).set('if-match', '"9"')).status).toBe(412);
    });

    it('unpublishes and exposes the change in the next public snapshot', async (): Promise<void> => {
      const response: request.Response = await admin()
        .post('/api/content/admin/projects/project-library-trails/unpublish')
        .set(auth)
        .set('if-match', '"1"');
      expect(response.status).toBe(200);
      expect(response.headers['etag']).toBe('"2"');
      expect(response.body.status).toBe('draft');
      const snapshot: request.Response = await request(app.getHttpServer()).get(
        '/api/content/snapshot?locale=fr',
      );
      expect(
        snapshot.body.projects.map((project: { id: string }): string => project.id),
      ).not.toContain('project-library-trails');
    });

    it('refuses to empty the English text of a published project', async (): Promise<void> => {
      const current: AdminProject = (
        await admin().get('/api/content/admin/projects/project-workshop-calendar').set(auth)
      ).body;
      const response: request.Response = await admin()
        .put('/api/content/admin/projects/project-workshop-calendar')
        .set(auth)
        .set('if-match', `"${current.version}"`)
        .send({ ...current, title: { fr: current.title.fr } });
      expect(response.status).toBe(422);
      expect(response.body.details).toContain('title.en');
    });

    it('answers 413 http.413 for a JSON body above 1 MB, as problem+json', async (): Promise<void> => {
      const current: AdminProject = (
        await admin().get('/api/content/admin/projects/project-neighborhood-atlas').set(auth)
      ).body;
      const response: request.Response = await admin()
        .put('/api/content/admin/projects/project-neighborhood-atlas')
        .set(auth)
        .set('if-match', `"${current.version}"`)
        .send({ ...current, padding: 'x'.repeat(1024 * 1024) });
      expect(response.status).toBe(413);
      expect(response.headers['content-type']).toContain('application/problem+json');
      expect(response.body.code).toBe('http.413');
    });

    it('saves the search texts and publishes them per locale, without fallback', async (): Promise<void> => {
      const current: AdminProject = (
        await admin().get('/api/content/admin/projects/project-neighborhood-atlas').set(auth)
      ).body;
      expect(current.seo).toEqual({ title: {}, description: {}, keywords: { fr: [] } });
      const seo: AdminProject['seo'] = {
        title: { fr: 'Neighborhood Atlas, un outil sur mesure' },
        description: { en: 'A custom CRM built for Open Reading Collective.' },
        keywords: { fr: ['CRM', 'outil métier'], en: ['custom CRM'] },
      };
      const saved: request.Response = await admin()
        .put('/api/content/admin/projects/project-neighborhood-atlas')
        .set(auth)
        .set('if-match', `"${current.version}"`)
        .send({ ...current, seo });
      expect(saved.status).toBe(200);
      expect(saved.body.seo).toEqual(seo);
      const openReadingCollective = async (locale: string): Promise<unknown> =>
        (
          (await admin().get(`/api/content/snapshot?locale=${locale}`)).body as {
            projects: { slug: string; seo: unknown }[];
          }
        ).projects.find((p): boolean => p.slug === 'neighborhood-atlas')?.seo;
      await expect(openReadingCollective('fr')).resolves.toEqual({
        title: 'Neighborhood Atlas, un outil sur mesure',
        description: null,
        keywords: ['CRM', 'outil métier'],
      });
      await expect(openReadingCollective('en')).resolves.toEqual({
        title: null,
        description: 'A custom CRM built for Open Reading Collective.',
        keywords: ['custom CRM'],
      });
    });

    describe('media', (): void => {
      let uploaded: Media;

      it('uploads an image, re-encoded and stored under its id', async (): Promise<void> => {
        const png: Buffer = solidPng(1600, 900);
        const response: request.Response = await admin()
          .post('/api/content/admin/media')
          .set(auth)
          .attach('file', png, 'cover.png');
        expect(response.status).toBe(201);
        uploaded = response.body;
        expect(uploaded).toEqual({
          id: expect.stringMatching(/^[0-9a-f-]{36}$/),
          kind: 'image',
          src: `/media/${uploaded.id}.webp`,
          width: 1600,
          height: 900,
          bytes: expect.any(Number),
        });
        expect(readdirSync(mediaDirectory).sort()).toEqual([
          `${uploaded.id}-960.webp`,
          `${uploaded.id}.webp`,
        ]);
        const again: request.Response = await admin()
          .post('/api/content/admin/media')
          .set(auth)
          .attach('file', png, 'same.png');
        expect(again.body.id).toBe(uploaded.id);
      });

      it('refuses a file that is not an image (415) and an anonymous upload (401)', async (): Promise<void> => {
        const svg: Buffer = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>');
        const refused: request.Response = await admin()
          .post('/api/content/admin/media')
          .set(auth)
          .attach('file', svg, 'image.svg');
        expect(refused.status).toBe(415);
        expect(refused.body.code).toBe('content.media-unsupported');
        const anonymous: request.Response = await admin()
          .post('/api/content/admin/media')
          .attach('file', svg, 'image.svg');
        expect(anonymous.status).toBe(401);
      });

      it('serves the files with an immutable cache and nosniff, and nothing else', async (): Promise<void> => {
        const full: request.Response = await admin().get(uploaded.src);
        expect(full.status).toBe(200);
        expect(full.headers['content-type']).toBe('image/webp');
        expect(full.headers['cache-control']).toBe('public, max-age=31536000, immutable');
        expect(full.headers['x-content-type-options']).toBe('nosniff');
        expect((await admin().get(`/media/${uploaded.id}-960.webp`)).status).toBe(200);
        for (const path of [
          `/media/${uploaded.id}.webp.tmp`,
          '/media/0b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e.webp',
          '/media/',
          '/media/../package.json',
        ]) {
          const missing: request.Response = await admin().get(path);
          expect(missing.status).toBe(404);
          expect(missing.headers['content-type'], path).toContain('application/problem+json');
        }
      });

      it('saves a cover, lists the media, then refuses an unknown one (422)', async (): Promise<void> => {
        const current: AdminProject = (
          await admin().get('/api/content/admin/projects/project-accessibility-notebook').set(auth)
        ).body;
        const saved: request.Response = await admin()
          .put('/api/content/admin/projects/project-accessibility-notebook')
          .set(auth)
          .set('if-match', `"${current.version}"`)
          .send({ ...current, cover: { media: uploaded.id, alt: { fr: 'Tableau', en: 'Board' } } });
        expect(saved.status).toBe(200);
        expect(saved.body.media).toEqual([uploaded]);
        const snapshot: { projects: { slug: string; cover: unknown }[] } = (
          await admin().get('/api/content/snapshot?locale=en')
        ).body;
        expect(
          snapshot.projects.find((p): boolean => p.slug === 'accessibility-notebook')?.cover,
        ).toEqual({
          src: uploaded.src,
          small: `/media/${uploaded.id}-960.webp`,
          width: 1600,
          height: 900,
          alt: 'Board',
        });

        const unknown: string = '0b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e';
        const refused: request.Response = await admin()
          .put('/api/content/admin/projects/project-accessibility-notebook')
          .set(auth)
          .set('if-match', `"${saved.body.version}"`)
          .send({
            ...current,
            cover: { media: unknown, alt: { fr: 'Tableau', en: 'Board' } },
          });
        expect(refused.status).toBe(422);
        expect(refused.body).toMatchObject({ code: 'content.media-not-found', details: [unknown] });
      });

      it('purges a media seven days after its last reference was removed', async (): Promise<void> => {
        const current: AdminProject = (
          await admin().get('/api/content/admin/projects/project-accessibility-notebook').set(auth)
        ).body;
        const cleared: request.Response = await admin()
          .put('/api/content/admin/projects/project-accessibility-notebook')
          .set(auth)
          .set('if-match', `"${current.version}"`)
          .send({ ...current, cover: null });
        expect(cleared.body.media).toEqual([]);
        const purge: PurgeMedia = app.get<PurgeMedia>(PurgeMedia);
        await expect(purge.execute()).resolves.toEqual({ purged: [] });
        clock.current = new Date(clock.current.getTime() + MEDIA_GRACE_MS + 1);
        await expect(purge.execute()).resolves.toEqual({ purged: [uploaded.id] });
        expect(existsSync(join(mediaDirectory, `${uploaded.id}.webp`))).toBe(false);
        expect(readdirSync(mediaDirectory)).toEqual([]);
      });

      it('stores an MP4 video as sent, with the size of its track (D57)', async (): Promise<void> => {
        const video: Buffer = tinyMp4(1280, 720);
        const response: request.Response = await admin()
          .post('/api/content/admin/media')
          .set(auth)
          .attach('file', video, 'demo.mp4');
        expect(response.status).toBe(201);
        expect(response.body).toEqual({
          id: expect.stringMatching(/^[0-9a-f-]{36}$/),
          kind: 'video',
          src: `/media/${response.body.id}.mp4`,
          width: 1280,
          height: 720,
          bytes: video.byteLength,
        });
        expect(readdirSync(mediaDirectory)).toContain(`${response.body.id}.mp4`);
        const served: request.Response = await admin().get(response.body.src);
        expect(served.status).toBe(200);
        expect(served.headers['content-type']).toBe('video/mp4');
      });

      it('stores a PDF as sent and serves it inline, out of the search engines (D62)', async (): Promise<void> => {
        const pdf: Buffer = Buffer.from('%PDF-1.7 demonstration');
        const response: request.Response = await admin()
          .post('/api/content/admin/media')
          .set(auth)
          .attach('file', pdf, 'resume.pdf');
        expect(response.status).toBe(201);
        expect(response.body).toMatchObject({
          kind: 'document',
          src: `/media/${response.body.id}.pdf`,
          width: 0,
          height: 0,
          bytes: pdf.byteLength,
        });
        const served: request.Response = await admin().get(response.body.src).buffer(true);
        expect(served.status).toBe(200);
        expect(served.headers).toMatchObject({
          'content-type': 'application/pdf',
          'content-disposition': 'inline; filename="cv.pdf"',
          'x-robots-tag': 'noindex',
          'x-content-type-options': 'nosniff',
          'cache-control': 'public, max-age=31536000, immutable',
        });
        expect(Number(served.headers['content-length'])).toBe(pdf.byteLength);
        const tooLarge: request.Response = await admin()
          .post('/api/content/admin/media')
          .set(auth)
          .attach('file', Buffer.concat([pdf, Buffer.alloc(5 * 1024 * 1024)]), 'huge.pdf');
        expect(tooLarge.status).toBe(413);
        expect(tooLarge.body.code).toBe('content.media-too-large');
      });
    });

    it('accepts every seeded project back unchanged through the revision contract', async (): Promise<void> => {
      const list: { member: AdminProject[] } = (
        await admin().get('/api/content/admin/projects').set(auth)
      ).body;
      for (const project of list.member) {
        const response: request.Response = await admin()
          .put(`/api/content/admin/projects/${project.id}`)
          .set(auth)
          .set('if-match', `"${project.version}"`)
          .send(project);
        expect([project.slug, response.status]).toEqual([project.slug, 200]);
      }
    });

    it('creates a draft after the last project, with a free slug from its French title', async (): Promise<void> => {
      const list: { member: AdminProject[] } = (
        await admin().get('/api/content/admin/projects').set(auth)
      ).body;
      const source: AdminProject | undefined = list.member.find(
        (project: AdminProject): boolean => project.slug === 'library-trails',
      );
      if (!source) throw new Error('library-trails missing');
      const created: request.Response = await admin()
        .post('/api/content/admin/projects')
        .set(auth)
        .send({ ...source, title: { fr: 'Library Trails', en: 'Library Trails' } });
      expect(created.status).toBe(201);
      expect(created.headers['etag']).toBe('"1"');
      expect(created.body).toMatchObject({ slug: 'library-trails-2', status: 'draft', version: 1 });
      expect(created.body.position).toBeGreaterThan(
        Math.max(...list.member.map((project: AdminProject): number => project.position)),
      );
      const read: request.Response = await admin()
        .get(`/api/content/admin/projects/${created.body.id}`)
        .set(auth);
      expect(read.status).toBe(200);
      expect(read.body.title).toEqual({ fr: 'Library Trails', en: 'Library Trails' });
      expect((await admin().post('/api/content/admin/projects').send(source)).status).toBe(401);
    });

    it('publishes and reclassifies articles through one versioned administration API', async (): Promise<void> => {
      const base: string = '/api/content/admin/articles';
      expect((await admin().get(base)).status).toBe(401);
      const original: request.Response = await admin()
        .get(base + '/project-library-trails')
        .set(auth);
      const projects: { key: string; label: { fr: string; en: string } } = {
        key: 'projects',
        label: { fr: 'Projets', en: 'Projects' },
      };
      const legacyTechs: readonly string[] = ['vue', 'typescript', 'css'];
      expect(original.body.taxonomy).toEqual({
        category: projects,
        tags: legacyTechs.map((key) => ({ key, label: { fr: key, en: key } })),
      });
      const legacy: request.Response = await admin()
        .get('/api/content/admin/projects/project-library-trails')
        .set(auth);
      expect(legacy.body).toMatchObject({ techs: legacyTechs, taxonomy: { tags: [] } });
      const created: request.Response = await admin()
        .post(base)
        .set(auth)
        .send({
          ...original.body,
          taxonomy: { category: projects, tags: [] },
          title: { fr: 'Catalogue unifié', en: 'Unified catalogue' },
        });
      expect(created.status).toBe(201);
      const path: string = base + '/' + created.body.id;
      const slug: string = created.body.slug;
      const listed: request.Response = await admin().get(base).set(auth);
      expect(listed.body.member).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: 'project-library-trails' }),
          expect.objectContaining({ id: created.body.id }),
        ]),
      );

      const published: request.Response = await admin()
        .post(path + '/publish')
        .set(auth)
        .set('if-match', '"1"');
      expect(published.status).toBe(200);
      const fr: string = '/api/content/snapshot?locale=fr';
      const before: request.Response = await admin().get(fr);
      expect(before.body.projects).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            slug,
            techs: legacyTechs,
            taxonomy: {
              category: { key: 'projects', label: 'Projets' },
              tags: legacyTechs.map((key) => ({ key, label: key })),
            },
          }),
        ]),
      );

      const taxonomy = {
        category: { key: 'engineering', label: { fr: 'Ingénierie', en: 'Engineering' } },
        tags: [{ key: 'web', label: { fr: 'Web', en: 'Web' } }],
      } as const;
      const changed: request.Response = await admin()
        .put(path)
        .set(auth)
        .set('if-match', '"2"')
        .send({ ...published.body, techs: undefined, taxonomy });
      expect(changed.status).toBe(200);
      expect(changed.headers['etag']).toBe('"3"');
      expect(changed.body.taxonomy).toEqual(taxonomy);
      expect(changed.body.techs).toEqual([]);
      const after: request.Response = await admin().get(fr);
      expect(after.body.projects).not.toEqual(
        expect.arrayContaining([expect.objectContaining({ slug })]),
      );
      expect(after.body.articles).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            slug,
            taxonomy: {
              category: { key: 'engineering', label: 'Ingénierie' },
              tags: [{ key: 'web', label: 'Web' }],
            },
          }),
        ]),
      );
      expect(
        (
          await admin()
            .post(path + '/unpublish')
            .set(auth)
            .set('if-match', '"2"')
        ).status,
      ).toBe(412);
      expect(
        (
          await admin()
            .post(path + '/unpublish')
            .set(auth)
            .set('if-match', '"3"')
        ).status,
      ).toBe(200);
    });

    it('copies, previews, orders and deletes through the article API', async (): Promise<void> => {
      const base: string = '/api/content/admin/articles';
      const snapshot = async (): Promise<{ revision: number; projects: { slug: string }[] }> =>
        (await admin().get('/api/content/snapshot?locale=en')).body;
      const before: Awaited<ReturnType<typeof snapshot>> = await snapshot();
      const source: string = `${base}/project-neighborhood-atlas`;

      const copied: request.Response = await admin().post(`${source}/duplicate`).set(auth);
      expect(copied.status).toBe(201);
      expect(copied.headers['etag']).toBe('"1"');
      expect(copied.body).toMatchObject({ status: 'draft', featured: false, version: 1 });
      expect(copied.body.title.fr).toMatch(/ \(copie\)$/);
      expect(copied.body.title.en).toMatch(/ \(copy\)$/);

      const preview: request.Response = await admin()
        .get(`${base}/${copied.body.id}/preview?locale=en`)
        .set(auth);
      expect(preview.status).toBe(200);
      expect(preview.headers['cache-control']).toBe('no-store');
      expect(preview.body).toMatchObject({
        slug: copied.body.slug,
        title: copied.body.title.en,
        article: { type: 'doc' },
      });

      const list: request.Response = await admin().get(base).set(auth);
      const ids: string[] = list.body.member.map(({ id }: { id: string }): string => id);
      expect(ids.at(-1)).toBe(copied.body.id);
      expect((await snapshot()).revision).toBe(before.revision);
      const reorder = (order: string[], version: string): request.Test =>
        admin().put(`${base}/order`).set(auth).set('if-match', version).send({ ids: order });
      const version: string = list.headers['etag'] as string;
      const ordered: request.Response = await reorder([...ids].reverse(), version);
      expect(ordered.status).toBe(200);
      expect(ordered.body.member.map(({ id }: { id: string }): string => id)).toEqual(
        [...ids].reverse(),
      );
      const after: Awaited<ReturnType<typeof snapshot>> = await snapshot();
      expect(after.revision).toBe(before.revision + 1);
      expect(after.projects.map(({ slug }): string => slug)).toEqual(
        before.projects.map(({ slug }): string => slug).reverse(),
      );
      expect((await reorder(ids, version)).status).toBe(412);
      expect((await reorder(ids.slice(1), ordered.headers['etag'] as string)).status).toBe(422);
      expect((await reorder(ids, ordered.headers['etag'] as string)).status).toBe(200);

      const published: request.Response = await admin().get(source).set(auth);
      const refused: request.Response = await admin()
        .delete(source)
        .set(auth)
        .set('if-match', published.headers['etag'] as string);
      expect(refused.status).toBe(409);
      expect(refused.body.code).toBe('content.article-published');
      const removed: request.Response = await admin()
        .delete(`${base}/${copied.body.id}`)
        .set(auth)
        .set('if-match', '"1"');
      expect(removed.status).toBe(204);
      expect((await admin().get(`${base}/${copied.body.id}`).set(auth)).status).toBe(404);
      expect((await snapshot()).projects).toEqual(before.projects);
    });

    describe('timeline', (): void => {
      const base: string = '/api/content/admin/timeline';
      const body: Record<string, unknown> = {
        title: { fr: 'Stage, Atelier', en: 'Internship, Atelier' },
        place: { fr: 'Ville-Exemple', en: 'Ville-Exemple' },
        description: { fr: 'Outils internes.', en: 'Internal tools.' },
        start: { year: 2025, month: 2 },
        end: null,
        techs: ['vue'],
      };

      it('refuses an anonymous call before its body (401)', async (): Promise<void> => {
        const response: request.Response = await admin()
          .post(`${base}/experience/entries`)
          .send({ title: 1 });
        expect(response.status).toBe(401);
      });

      it('creates, edits, moves and deletes an experience', async (): Promise<void> => {
        const list: request.Response = await admin().get(`${base}/experience/entries`).set(auth);
        expect(list.status).toBe(200);
        expect(list.body.member.map((e: { id: string }): string => e.id)).toEqual([
          'paper-lantern-studio',
          'open-reading-collective',
          'independent-interface-practice',
        ]);
        const listVersion: string = list.headers['etag'] as string;

        const created: request.Response = await admin()
          .post(`${base}/experience/entries`)
          .set(auth)
          .send(body);
        expect(created.status).toBe(201);
        expect(created.headers['etag']).toBe('"1"');
        expect(created.body).toMatchObject({ kind: 'experience', position: 3, end: null });
        const id: string = created.body.id;

        // The creation changed the list: the version read before it is stale.
        const stale: request.Response = await admin()
          .put(`${base}/experience/order`)
          .set(auth)
          .set('if-match', listVersion)
          .send({
            ids: [
              id,
              'paper-lantern-studio',
              'open-reading-collective',
              'independent-interface-practice',
            ],
          });
        expect(stale.status).toBe(412);

        const revised: request.Response = await admin()
          .put(`${base}/experience/entries/${id}`)
          .set(auth)
          .set('if-match', '"1"')
          .send({ ...body, end: { year: 2025, month: 7 } });
        expect(revised.status).toBe(200);
        expect(revised.headers['etag']).toBe('"2"');

        const current: request.Response = await admin().get(`${base}/experience/entries`).set(auth);
        const moved: request.Response = await admin()
          .put(`${base}/experience/order`)
          .set(auth)
          .set('if-match', current.headers['etag'] as string)
          .send({
            ids: [
              id,
              'paper-lantern-studio',
              'open-reading-collective',
              'independent-interface-practice',
            ],
          });
        expect(moved.status).toBe(200);
        expect(moved.body.member[0]).toMatchObject({ id, position: 0, version: 2 });

        // The snapshot follows the dates, not the position just written (D36).
        const snapshot: request.Response = await admin().get('/api/content/snapshot?locale=en');
        expect(
          snapshot.body.timeline
            .filter((e: { kind: string }): boolean => e.kind === 'experience')
            .map((e: { title: string }): string => e.title),
        ).toEqual([
          'Junior Designer, Paper Lantern Studio — fictional',
          'Interface Designer, Open Reading Collective — fictional',
          'Independent Design — fictional practice',
          'Internship, Atelier',
        ]);

        expect(
          (
            await admin()
              .delete(`${base}/experience/entries/${id}`)
              .set(auth)
              .set('if-match', '"1"')
          ).status,
        ).toBe(412);
        const deleted: request.Response = await admin()
          .delete(`${base}/experience/entries/${id}`)
          .set(auth)
          .set('if-match', '"2"');
        expect(deleted.status).toBe(200);
        expect(deleted.body.member.map((e: { position: number }): number => e.position)).toEqual([
          0, 1, 2,
        ]);
        expect((await admin().get(`${base}/experience/entries/${id}`).set(auth)).status).toBe(404);
      });

      it('publishes the logo of an entry and purges it once the entry is deleted', async (): Promise<void> => {
        const logo: Media = (
          await admin()
            .post('/api/content/admin/media')
            .set(auth)
            .attach('file', solidPng(256, 256), 'logo.png')
        ).body;
        const created: request.Response = await admin()
          .post(`${base}/education/entries`)
          .set(auth)
          .send({ ...body, logo: logo.id });
        expect(created.status).toBe(201);
        expect(created.body).toMatchObject({ logo: logo.id, media: [logo] });
        const read: request.Response = await admin()
          .get(`${base}/education/entries/${created.body.id}`)
          .set(auth);
        expect(read.body).toEqual(created.body);
        const snapshot: { timeline: { id: string; logo?: unknown }[] } = (
          await admin().get('/api/content/snapshot?locale=fr')
        ).body;
        expect(snapshot.timeline.find((e): boolean => e.id === created.body.id)?.logo).toEqual({
          src: logo.src,
          small: null,
          width: 256,
          height: 256,
        });
        expect(snapshot.timeline.filter((e): boolean => 'logo' in e)).toHaveLength(1);

        const purge: PurgeMedia = app.get<PurgeMedia>(PurgeMedia);
        clock.current = new Date(clock.current.getTime() + MEDIA_GRACE_MS + 1);
        expect((await purge.execute()).purged).not.toContain(logo.id);
        const deleted: request.Response = await admin()
          .delete(`${base}/education/entries/${created.body.id}`)
          .set(auth)
          .set('if-match', '"1"');
        expect(deleted.status).toBe(200);
        expect((await purge.execute()).purged).not.toContain(logo.id);
        clock.current = new Date(clock.current.getTime() + MEDIA_GRACE_MS + 1);
        expect((await purge.execute()).purged).toContain(logo.id);
      });

      it('refuses an entry without English (422) and an entry of the other kind (404)', async (): Promise<void> => {
        const incomplete: request.Response = await admin()
          .post(`${base}/education/entries`)
          .set(auth)
          .send({ ...body, title: { fr: 'Licence' } });
        expect(incomplete.status).toBe(422);
        expect(incomplete.body.errors).toEqual([
          { field: 'title.en', message: expect.any(String) },
        ]);
        expect(
          (await admin().get(`${base}/education/entries/open-reading-collective`).set(auth)).status,
        ).toBe(404);
      });

      it('accepts every seeded entry back unchanged through the request contract', async (): Promise<void> => {
        for (const kind of ['education', 'experience']) {
          const list: { member: (Record<string, unknown> & { id: string; version: number })[] } = (
            await admin().get(`${base}/${kind}/entries`).set(auth)
          ).body;
          for (const { id, version, title, place, description, start, end, techs } of list.member) {
            const response: request.Response = await admin()
              .put(`${base}/${kind}/entries/${id}`)
              .set(auth)
              .set('if-match', `"${version}"`)
              .send({ title, place, description, start, end, techs });
            expect([id, response.status]).toEqual([id, 200]);
          }
        }
      });
    });

    describe('faq', (): void => {
      const base: string = '/api/content/admin/faq';
      const body: Record<string, unknown> = {
        question: { fr: 'Proposes-tu de la maintenance ?', en: 'Do you offer maintenance?' },
        answer: { fr: 'Oui, sur devis.', en: 'Yes, on quotation.' },
      };
      const seeded: readonly string[] = [
        'availability',
        'employment-status',
        'technologies',
        'remote-work',
        'project-duration',
        'contact',
      ];

      it('refuses an anonymous call before its body (401)', async (): Promise<void> => {
        expect((await admin().post(`${base}/entries`).send({ question: 1 })).status).toBe(401);
        expect((await admin().get(`${base}/entries`)).status).toBe(401);
      });

      it('creates, edits, moves and deletes a question, the snapshot following its order', async (): Promise<void> => {
        const list: request.Response = await admin().get(`${base}/entries`).set(auth);
        expect(list.status).toBe(200);
        expect(list.body.member.map((e: { id: string }): string => e.id)).toEqual(seeded);
        expect(list.body.member[0].answer).toEqual({
          fr: '[À COMPLÉTER]',
          en: '[TO BE COMPLETED]',
        });
        const listVersion: string = list.headers['etag'] as string;

        const created: request.Response = await admin()
          .post(`${base}/entries`)
          .set(auth)
          .send(body);
        expect(created.status).toBe(201);
        expect(created.headers['etag']).toBe('"1"');
        expect(created.body).toMatchObject({ position: 6, version: 1 });
        const id: string = created.body.id;

        // The creation changed the list: the version read before it is stale.
        const stale: request.Response = await admin()
          .put(`${base}/order`)
          .set(auth)
          .set('if-match', listVersion)
          .send({ ids: [id, ...seeded] });
        expect(stale.status).toBe(412);

        const revised: request.Response = await admin()
          .put(`${base}/entries/${id}`)
          .set(auth)
          .set('if-match', '"1"')
          .send({ ...body, answer: { fr: 'Non.', en: 'No.' } });
        expect(revised.status).toBe(200);
        expect(revised.headers['etag']).toBe('"2"');

        const current: request.Response = await admin().get(`${base}/entries`).set(auth);
        const moved: request.Response = await admin()
          .put(`${base}/order`)
          .set(auth)
          .set('if-match', current.headers['etag'] as string)
          .send({ ids: [id, ...seeded] });
        expect(moved.status).toBe(200);
        expect(moved.body.member[0]).toMatchObject({ id, position: 0, version: 2 });

        const snapshot: request.Response = await admin().get('/api/content/snapshot?locale=en');
        expect(snapshot.body.faq[0]).toEqual({
          id,
          question: 'Do you offer maintenance?',
          answer: 'No.',
        });
        expect(snapshot.body.faq.map((e: { id: string }): string => e.id).slice(1)).toEqual(seeded);

        expect(
          (await admin().delete(`${base}/entries/${id}`).set(auth).set('if-match', '"1"')).status,
        ).toBe(412);
        const deleted: request.Response = await admin()
          .delete(`${base}/entries/${id}`)
          .set(auth)
          .set('if-match', '"2"');
        expect(deleted.status).toBe(200);
        expect(deleted.body.member.map((e: { id: string }): string => e.id)).toEqual(seeded);
        expect(deleted.body.member.map((e: { position: number }): number => e.position)).toEqual([
          0, 1, 2, 3, 4, 5,
        ]);
        expect((await admin().get(`${base}/entries/${id}`).set(auth)).status).toBe(404);
      });

      it('refuses a question without English (422) with its field', async (): Promise<void> => {
        const incomplete: request.Response = await admin()
          .post(`${base}/entries`)
          .set(auth)
          .send({ ...body, question: { fr: 'Question ?' } });
        expect(incomplete.status).toBe(422);
        expect(incomplete.body).toMatchObject({
          code: 'content.faq-entry-incomplete',
          errors: [{ field: 'question.en', message: expect.any(String) }],
        });
      });
    });

    describe('maintenance', (): void => {
      const base: string = '/api/content/admin/maintenance';

      it('refuses an anonymous call before its body (401)', async (): Promise<void> => {
        expect((await admin().get(base)).status).toBe(401);
        expect((await admin().put(base).send({ enabled: 1 })).status).toBe(401);
      });

      it('switches the public snapshot at once, then back off, without a content revision', async (): Promise<void> => {
        const read: request.Response = await admin().get(base).set(auth);
        expect(read.status).toBe(200);
        expect(read.body).toMatchObject({ enabled: false, message: { fr: '' } });
        const before: request.Response = await admin().get('/api/content/snapshot?locale=en');
        expect(before.body.maintenance).toEqual({ enabled: false, message: '' });
        expect((await admin().put(base).set(auth).send({ enabled: true })).status).toBe(428);
        const on: request.Response = await admin()
          .put(base)
          .set(auth)
          .set('if-match', read.headers['etag'] as string)
          .send({ enabled: true, message: { fr: 'Retour à 14 h.' } });
        expect(on.status).toBe(200);
        expect(on.body).toMatchObject({ enabled: true, version: read.body.version + 1 });
        const during: request.Response = await admin().get('/api/content/snapshot?locale=en');
        expect(during.body.maintenance).toEqual({ enabled: true, message: 'Retour à 14 h.' });
        expect(during.body.revision).toBe(before.body.revision);
        const stale: request.Response = await admin()
          .put(base)
          .set(auth)
          .set('if-match', read.headers['etag'] as string)
          .send({ enabled: false });
        expect(stale.status).toBe(412);
        const off: request.Response = await admin()
          .put(base)
          .set(auth)
          .set('if-match', on.headers['etag'] as string)
          .send({ enabled: false });
        expect(off.status).toBe(200);
        expect(
          (await admin().get('/api/content/snapshot?locale=fr')).body.maintenance.enabled,
        ).toBe(false);
      });
    });

    describe('site settings', (): void => {
      const base: string = '/api/content/admin/site-settings';

      it('refuses an anonymous call before its body (401)', async (): Promise<void> => {
        expect((await admin().get(base)).status).toBe(401);
        expect((await admin().put(base).send({ sections: 1 })).status).toBe(401);
      });

      it('publishes a revision with a new content revision, then the untouched site again', async (): Promise<void> => {
        const read: request.Response = await admin().get(base).set(auth);
        expect(read.status).toBe(200);
        expect(read.body).toMatchObject({ copy: {}, heroTechs: [], socialImage: null, media: [] });
        const { version, sections, copy, heroTechs, socialImage, cv, availability } = read.body;
        const settings: Record<string, unknown> = {
          sections,
          copy,
          heroTechs,
          socialImage,
          cv,
          availability,
        };
        const before: request.Response = await admin().get('/api/content/snapshot?locale=en');
        const [first, ...others] = sections;
        const body: Record<string, unknown> = {
          ...settings,
          sections: [others[0], first, ...others.slice(1)],
          copy: { 'hero.hello': { fr: 'Bonjour', en: 'Hello' } },
        };
        expect((await admin().put(base).set(auth).send(body)).status).toBe(428);
        const saved: request.Response = await admin()
          .put(base)
          .set(auth)
          .set('if-match', read.headers['etag'] as string)
          .send(body);
        expect(saved.status).toBe(200);
        expect(saved.headers['etag']).toBe(`"${version + 1}"`);
        const after: request.Response = await admin().get('/api/content/snapshot?locale=en');
        expect(after.body.revision).toBe(before.body.revision + 1);
        expect(after.body.site.copy).toEqual({ 'hero.hello': 'Hello' });
        expect(after.body.site.sections[1].key).toBe(first.key);
        const missing: request.Response = await admin()
          .put(base)
          .set(auth)
          .set('if-match', saved.headers['etag'] as string)
          .send({ ...body, socialImage: '00000000-0000-4000-8000-000000000009' });
        expect(missing.status).toBe(422);
        expect(missing.body.code).toBe('content.media-not-found');
        const stale: request.Response = await admin()
          .put(base)
          .set(auth)
          .set('if-match', read.headers['etag'] as string)
          .send(body);
        expect(stale.status).toBe(412);
        const back: request.Response = await admin()
          .put(base)
          .set(auth)
          .set('if-match', saved.headers['etag'] as string)
          .send(settings);
        expect(back.status).toBe(200);
        expect((await admin().get('/api/content/snapshot?locale=en')).body.site).toEqual(
          before.body.site,
        );
      });

      it('publishes the CV with its size, refuses an image in its place and purges it once dropped', async (): Promise<void> => {
        const pdf: Buffer = Buffer.from('%PDF-1.7 published');
        const upload = async (bytes: Buffer): Promise<string> =>
          (await admin().post('/api/content/admin/media').set(auth).attach('file', bytes, 'a.bin'))
            .body.id;
        const document: string = await upload(pdf);
        const image: string = await upload(solidPng(20, 20));
        const save = async (cv: Record<'fr' | 'en', string | null>): Promise<request.Response> => {
          const read: request.Response = await admin().get(base).set(auth);
          return admin()
            .put(base)
            .set(auth)
            .set('if-match', read.headers['etag'] as string)
            .send({ ...read.body, cv });
        };
        const refused: request.Response = await save({ fr: document, en: image });
        expect(refused.status).toBe(422);
        expect(refused.body).toMatchObject({
          code: 'content.cv-not-document',
          details: ['cv.en'],
        });
        expect((await save({ fr: document, en: null })).status).toBe(200);
        for (const locale of ['fr', 'en']) {
          expect(
            (await admin().get(`/api/content/snapshot?locale=${locale}`)).body.site.cv,
          ).toEqual({ url: `/media/${document}.pdf`, bytes: pdf.byteLength });
        }
        const purge: PurgeMedia = app.get<PurgeMedia>(PurgeMedia);
        clock.current = new Date(clock.current.getTime() + MEDIA_GRACE_MS + 1);
        expect((await purge.execute()).purged).not.toContain(document);
        expect((await save({ fr: null, en: null })).body.media).toEqual([]);
        clock.current = new Date(clock.current.getTime() + MEDIA_GRACE_MS + 1);
        expect((await purge.execute()).purged).toContain(document);
        expect(existsSync(join(mediaDirectory, `${document}.pdf`))).toBe(false);
      });

      it('refuses a hidden contact section (422) with its field', async (): Promise<void> => {
        const read: request.Response = await admin().get(base).set(auth);
        const sections: { key: string }[] = read.body.sections;
        const refused: request.Response = await admin()
          .put(base)
          .set(auth)
          .set('if-match', read.headers['etag'] as string)
          .send({
            ...read.body,
            sections: sections.map((section: { key: string }) =>
              section.key === 'contact' ? { ...section, visible: false } : section,
            ),
          });
        expect(refused.status).toBe(422);
        expect(refused.body.errors).toEqual([
          { field: 'sections.5.visible', message: expect.any(String) },
        ]);
      });
    });

    describe('skills', (): void => {
      const base: string = '/api/content/admin/skills';

      it('refuses an anonymous call before its body (401)', async (): Promise<void> => {
        expect((await admin().get(base)).status).toBe(401);
        expect((await admin().put(base).send({ groups: 1 })).status).toBe(401);
      });

      it('accepts the seeded groups back, then publishes an added one', async (): Promise<void> => {
        const read: request.Response = await admin().get(base).set(auth);
        expect(read.status).toBe(200);
        const groups: { id: string }[] = read.body.groups;
        expect(groups.map((group: { id: string }): string => group.id)).toEqual([
          'front-end',
          'back-end',
          'cms',
          'outils',
        ]);
        const saved: request.Response = await admin()
          .put(base)
          .set(auth)
          .set('if-match', read.headers['etag'] as string)
          .send({
            groups: [
              {
                domain: { fr: 'Données', en: 'Data' },
                usage: { fr: 'Petites API.', en: 'Small APIs.' },
                techs: ['nodejs'],
              },
              ...groups,
            ],
          });
        expect(saved.status).toBe(200);
        expect(saved.body.groups.slice(1)).toEqual(groups);
        const snapshot: request.Response = await admin().get('/api/content/snapshot?locale=en');
        expect(snapshot.body.skills[0]).toEqual({
          id: saved.body.groups[0].id,
          domain: 'Data',
          usage: 'Small APIs.',
          techs: [{ key: 'nodejs', language: null }],
        });
        const stale: request.Response = await admin()
          .put(base)
          .set(auth)
          .set('if-match', read.headers['etag'] as string)
          .send({ groups: [] });
        expect(stale.status).toBe(412);
        const back: request.Response = await admin()
          .put(base)
          .set(auth)
          .set('if-match', saved.headers['etag'] as string)
          .send({ groups });
        expect(back.body.groups).toEqual(groups);
      });
    });

    describe('site texts', (): void => {
      it('refuses an anonymous call before its body (401)', async (): Promise<void> => {
        expect((await admin().put('/api/content/admin/profile').send({ facts: 1 })).status).toBe(
          401,
        );
        expect((await admin().get('/api/content/admin/legal/notice')).status).toBe(401);
      });

      it('accepts the seeded profile back, then publishes a new link', async (): Promise<void> => {
        const loaded: request.Response = await admin().get('/api/content/admin/profile').set(auth);
        expect(loaded.status).toBe(200);
        const { version, ...profile } = loaded.body as Record<string, unknown> & {
          version: number;
          links: unknown[];
        };
        expect(loaded.headers['etag']).toBe(`"${version}"`);
        const saved: request.Response = await admin()
          .put('/api/content/admin/profile')
          .set(auth)
          .set('if-match', `"${version}"`)
          .send({
            ...profile,
            links: [
              ...profile.links,
              { kind: 'malt', url: 'https://example.com/demo/freelance', label: null },
            ],
          });
        expect(saved.status).toBe(200);
        expect(saved.headers['etag']).toBe(`"${version + 1}"`);
        const stale: request.Response = await admin()
          .put('/api/content/admin/profile')
          .set(auth)
          .set('if-match', `"${version}"`)
          .send(profile);
        expect(stale.status).toBe(412);
        const snapshot: request.Response = await admin().get('/api/content/snapshot?locale=fr');
        expect(
          snapshot.body.profile.links.map((link: { kind: string }): string => link.kind),
        ).toEqual(['email', 'github', 'linkedin', 'malt']);
      });

      it('accepts each seeded legal document back, dated by the save', async (): Promise<void> => {
        for (const kind of ['notice', 'privacy']) {
          const loaded: request.Response = await admin()
            .get(`/api/content/admin/legal/${kind}`)
            .set(auth);
          expect(loaded.status).toBe(200);
          const saved: request.Response = await admin()
            .put(`/api/content/admin/legal/${kind}`)
            .set(auth)
            .set('if-match', loaded.headers['etag'] as string)
            .send({ body: loaded.body.body });
          expect([kind, saved.status]).toEqual([kind, 200]);
          expect(saved.body.version).toBe(loaded.body.version + 1);
        }
        const snapshot: request.Response = await admin().get('/api/content/snapshot?locale=en');
        expect(snapshot.body.legal.privacy.updatedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(snapshot.body.legal.notice.document.content[0]).toEqual({
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Demonstration example' }],
        });
      });

      it('refuses an empty English document (422 on body.en)', async (): Promise<void> => {
        const loaded: request.Response = await admin()
          .get('/api/content/admin/legal/privacy')
          .set(auth);
        const response: request.Response = await admin()
          .put('/api/content/admin/legal/privacy')
          .set(auth)
          .set('if-match', loaded.headers['etag'] as string)
          .send({
            body: {
              fr: loaded.body.body.fr,
              en: { type: 'doc', content: [{ type: 'paragraph' }] },
            },
          });
        expect(response.status).toBe(422);
        expect(response.body.errors).toEqual([{ field: 'body.en', message: expect.any(String) }]);
      });
    });
  });
});

/**
 * Function tinyMp4
 *
 * @description
 * Builds the smallest MP4 the video probe accepts: an `ftyp` and a `moov` holding one video track
 * header of the supplied size (no media data, which the server never decodes).
 *
 * @param {number} width - Display width.
 * @param {number} height - Display height.
 * @returns {Buffer} File bytes.
 */
function tinyMp4(width: number, height: number): Buffer {
  const box = (type: string, ...parts: Buffer[]): Buffer => {
    const payload: Buffer = Buffer.concat(parts);
    const header: Buffer = Buffer.alloc(8);
    header.writeUInt32BE(8 + payload.length, 0);
    header.write(type, 4, 'ascii');
    return Buffer.concat([header, payload]);
  };
  const tkhd: Buffer = Buffer.alloc(84);
  tkhd.writeInt32BE(0x10000, 40);
  tkhd.writeInt32BE(0x10000, 56);
  tkhd.writeInt32BE(0x40000000, 72);
  tkhd.writeUInt32BE(width * 65536, 76);
  tkhd.writeUInt32BE(height * 65536, 80);
  const hdlr: Buffer = Buffer.concat([Buffer.alloc(8), Buffer.from('vide'), Buffer.alloc(13)]);
  return Buffer.concat([
    box('ftyp', Buffer.from('isom'), Buffer.alloc(4), Buffer.from('isommp41')),
    box('moov', box('trak', box('tkhd', tkhd), box('mdia', box('hdlr', hdlr)))),
  ]);
}

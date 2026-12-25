import { type ExecutionContext, type INestApplication, Logger } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test, type TestingModule } from '@nestjs/testing';
import type { Server } from 'node:http';
import type { Mock } from 'vitest';
import { AdminAuthModule } from '@vfortin/backend-auth';
import { PROBLEM_MAPPER, ProblemDetailsFilter } from '@vfortin/backend-http';
import {
  ArticlePublishedError,
  DeleteArticle,
  DispatchSiteBuild,
  DuplicateArticle,
  FigureNotVisualError,
  GetAdminArticle,
  GetPublishedContent,
  ListAdminArticles,
  MediaMissingError,
  MediaNotFoundError,
  type MediaRecord,
  MediaTooLargeError,
  NotFoundError,
  PublishArticle,
  type PublishedContent,
  PurgeMedia,
  ReorderArticles,
  ReviseArticle,
  CreateArticle,
  UnpublishArticle,
  UnsupportedMediaError,
  UploadMedia,
  VersionMismatchError,
} from '@vfortin/content-application';
import {
  AdminArticleListSchema,
  AdminProjectDtoSchema,
  ArticlePreviewDtoSchema,
  type ArticlePreviewDto,
  ContentSnapshotSchema,
  MediaDtoSchema,
  PROJECT_SEO_LIMITS,
  type ProjectRevisionRequest,
  ProjectRevisionRequestSchema,
  ArticleRevisionRequestSchema,
  type AdminArticleDto,
  type ArticleRevisionRequest,
  type ContentSnapshot,
} from '@vfortin/content-contracts';
import {
  ArticleDocument,
  DomainError,
  FaqEntry,
  LegalDocument,
  type LegalDocumentKind,
  LocalizedText,
  MaintenanceMode,
  Period,
  Article,
  type ArticleBlock,
  type ArticleRevision,
  SiteSettings,
  Slug,
  TimelineEntry,
  profileLinks,
} from '@vfortin/content-domain';
import { type JWK, SignJWT, exportJWK, generateKeyPair } from 'jose';
import { readFileSync } from 'node:fs';
import request from 'supertest';
import { AdminContentController } from '@internal/content-adapters-in/lib/http/controllers/admin-content/admin-content.controller';
import { AdminMediaController } from '@internal/content-adapters-in/lib/http/controllers/admin-media/admin-media.controller';
import { MediaUploadInterceptor } from '@internal/content-adapters-in/lib/http/interceptors/media-upload/media-upload.interceptor';
import {
  toAdminArticleDto,
  toArticleRevision,
} from '@internal/content-adapters-in/lib/http/presenters/admin-article/admin-article.presenter';
import { contentProblemMapper } from '@internal/content-adapters-in/lib/http/mappers/content-problem/content-problem.mapper';
import { toContentSnapshot } from '@internal/content-adapters-in/lib/http/presenters/content/content.presenter';
import { ContentController } from '@internal/content-adapters-in/lib/http/controllers/content/content.controller';
import { MediaPurgeJobs } from '@internal/content-adapters-in/lib/jobs/media-purge/media-purge.jobs';
import { SiteBuildJobs } from '@internal/content-adapters-in/lib/jobs/site-build/site-build.jobs';

/**
 * Constant ISSUER
 *
 * @description
 * Issuer claim used by the test JWT and the configured admin authentication module.
 */
const ISSUER: string = 'https://exemple.fr/api/auth';

/**
 * Type AdminFixture
 *
 * @description
 * Raw administrator project fixture: a revision with its identity and media.
 */
type AdminFixture = ProjectRevisionRequest & {
  id: string;
  slug: string;
  status: 'draft' | 'published';
  media: { id: string; src: string; width: number; height: number; bytes: number }[];
};

/**
 * Constant FIXTURE
 *
 * @description
 * Contract fixture used by content contract tests and this HTTP adapter test, converted into a domain
 * project.
 */
const FIXTURE: AdminFixture = JSON.parse(
  readFileSync(
    new URL(
      '../../../../../../contracts/content/src/lib/testing/admin-project.fixture.json',
      import.meta.url,
    ),
    'utf8',
  ),
) as AdminFixture;

/**
 * Constant [COVER, FIGURE]
 *
 * @description
 * Media of the fixture: its cover, then the figure of both documents.
 */
const [COVER, FIGURE] = FIXTURE.media.map((media: AdminFixture['media'][number]): MediaRecord => ({
  id: media.id,
  width: media.width,
  height: media.height,
  bytes: media.bytes,
  sha256: media.id.replaceAll('-', '').padEnd(64, '0'),
  kind: 'image',
  hasSmall: media.width > 960,
  createdAt: new Date('2026-10-01T00:00:00Z'),
  unlinkedAt: null,
})) as [MediaRecord, MediaRecord];

/**
 * Function projectFromFixture
 *
 * @description
 * Builds a valid project aggregate from the shared request fixture with a chosen persistence version.
 *
 * @param {number} version - Version stored on the generated aggregate; defaults to 3.
 * @returns {Article} Rehydrated project used by HTTP adapter tests.
 */
function projectFromFixture(version: number = 3): Article {
  const request: ProjectRevisionRequest = ProjectRevisionRequestSchema.parse(FIXTURE);
  return Article.rehydrate({
    ...toArticleRevision(request),
    techs: request.techs,
    id: FIXTURE.id,
    slug: Slug.of(FIXTURE.slug),
    status: FIXTURE.status,
    position: 0,
    version,
  });
}

/**
 * Constant t
 *
 * @description
 * Creates localized domain text for HTTP presenter test fixtures.
 *
 * @param {string} fr - French source text.
 * @param {string} en - Optional English translation.
 * @returns {LocalizedText} Normalized localized value.
 */
const t: (fr: string, en?: string) => LocalizedText = (fr: string, en?: string): LocalizedText =>
  LocalizedText.of('t', en === undefined ? { fr } : { fr, en });

/**
 * Function legal
 *
 * @description
 * Legal document of one paragraph per language, last saved at 23:30 UTC on 3 November 2026 (already
 * 4 November in Paris).
 *
 * @param {LegalDocumentKind} kind - Document kind.
 * @returns {LegalDocument} Document.
 */
const legal = (kind: LegalDocumentKind): LegalDocument =>
  LegalDocument.rehydrate({
    kind,
    body: LegalDocument.bodyOf({
      fr: {
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Texte' }] }],
      },
      en: {
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Text' }] }],
      },
    }),
    updatedAt: new Date('2026-11-03T23:30:00Z'),
    version: 1,
  });

/**
 * Function published
 *
 * @description
 * Public content fixture used to exercise locale conversion, media resolution and response contracts.
 *
 * @param {readonly MediaRecord[]} media - Stored media of the snapshot.
 * @returns {PublishedContent} Published content.
 */
const published = (media: readonly MediaRecord[] = [COVER, FIGURE]): PublishedContent => ({
  revision: 4,
  profile: {
    heroIntro: t('Bonjour', 'Hello'),
    aboutStatement: t('A'),
    aboutLead: t('L'),
    facts: [{ label: t('Basé à', 'Based in'), value: t('Ville-Exemple', 'Example Town') }],
    links: profileLinks([
      { kind: 'email', url: 'mailto:morgan@example.com', label: null },
      { kind: 'website', url: 'https://blog.example', label: 'Blog' },
    ]),
    version: 1,
  },
  articles: [projectFromFixture()],
  timeline: [
    TimelineEntry.rehydrate({
      id: 'bts',
      kind: 'education',
      title: t('Diplôme de création visuelle fictif', 'Fictional visual design diploma'),
      place: t('Ville-Exemple'),
      description: t('Lycée'),
      period: Period.of({ year: 2021, month: 9 }, { year: 2023, month: 6 }),
      techs: ['php'],
      logo: null,
      position: 0,
      version: 1,
    }),
  ],
  skills: [
    {
      id: 'front',
      domain: t('Front'),
      techs: [{ key: 'angular', language: null }],
      usage: t('Interfaces'),
      position: 0,
    },
  ],
  faq: [
    FaqEntry.rehydrate({
      id: 'remote-work',
      question: t('Travailles-tu à distance ?', 'Do you work remotely?'),
      answer: t('Oui.\nAussi sur site.'),
      position: 0,
      version: 1,
    }),
  ],
  media: new Map(media.map((record: MediaRecord): [string, MediaRecord] => [record.id, record])),
  legal: { notice: legal('notice'), privacy: legal('privacy') },
  settings: SiteSettings.initial(),
  maintenance: MaintenanceMode.initial(),
});

describe('ContentController, AdminContentController and AdminMediaController', (): void => {
  let app: INestApplication<Server>;
  let token: string;
  const useCases = {
    published: { execute: vi.fn<GetPublishedContent['execute']>() },
    list: { execute: vi.fn<ListAdminArticles['execute']>() },
    get: { execute: vi.fn<GetAdminArticle['execute']>() },
    create: { execute: vi.fn<CreateArticle['execute']>() },
    revise: { execute: vi.fn<ReviseArticle['execute']>() },
    publish: { execute: vi.fn<PublishArticle['execute']>() },
    unpublish: { execute: vi.fn<UnpublishArticle['execute']>() },
    reorder: { execute: vi.fn<ReorderArticles['execute']>() },
    duplicate: { execute: vi.fn<DuplicateArticle['execute']>() },
    remove: { execute: vi.fn<DeleteArticle['execute']>() },
    upload: { execute: vi.fn<UploadMedia['execute']>() },
  } satisfies {
    published: Pick<GetPublishedContent, 'execute'>;
    list: Pick<ListAdminArticles, 'execute'>;
    get: Pick<GetAdminArticle, 'execute'>;
    create: Pick<CreateArticle, 'execute'>;
    revise: Pick<ReviseArticle, 'execute'>;
    publish: Pick<PublishArticle, 'execute'>;
    unpublish: Pick<UnpublishArticle, 'execute'>;
    reorder: Pick<ReorderArticles, 'execute'>;
    duplicate: Pick<DuplicateArticle, 'execute'>;
    remove: Pick<DeleteArticle, 'execute'>;
    upload: Pick<UploadMedia, 'execute'>;
  };

  beforeAll(async (): Promise<void> => {
    const { publicKey, privateKey } = await generateKeyPair('EdDSA', { crv: 'Ed25519' });
    const jwk: JWK = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'EdDSA' };
    token = await new SignJWT({ role: 'admin', sid: 'f1' })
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
      imports: [AdminAuthModule.forRoot({ issuer: ISSUER, jwks: { keys: [jwk] } })],
      controllers: [ContentController, AdminContentController, AdminMediaController],
      providers: [
        { provide: GetPublishedContent, useValue: useCases.published },
        { provide: ListAdminArticles, useValue: useCases.list },
        { provide: GetAdminArticle, useValue: useCases.get },
        { provide: CreateArticle, useValue: useCases.create },
        { provide: ReviseArticle, useValue: useCases.revise },
        { provide: PublishArticle, useValue: useCases.publish },
        { provide: UnpublishArticle, useValue: useCases.unpublish },
        { provide: ReorderArticles, useValue: useCases.reorder },
        { provide: DuplicateArticle, useValue: useCases.duplicate },
        { provide: DeleteArticle, useValue: useCases.remove },
        { provide: UploadMedia, useValue: useCases.upload },
        { provide: PROBLEM_MAPPER, useValue: contentProblemMapper },
        { provide: APP_FILTER, useClass: ProblemDetailsFilter },
      ],
    }).compile();
    app = moduleRef.createNestApplication<INestApplication<Server>>();
    await app.init();
  });

  afterAll(async (): Promise<void> => {
    await app.close();
  });

  beforeEach((): void => {
    vi.clearAllMocks();
  });

  const server = (): ReturnType<typeof request> => request(app.getHttpServer());
  const admin: (call: request.Test) => request.Test = (call: request.Test): request.Test =>
    call.set('authorization', `Bearer ${token}`);

  describe('public snapshot', (): void => {
    it('serves the maintenance state per locale, English falling back on French', async (): Promise<void> => {
      useCases.published.execute.mockResolvedValue({
        ...published(),
        maintenance: MaintenanceMode.rehydrate({
          enabled: true,
          message: { fr: 'Retour à 14 h.' },
          version: 2,
        }),
      });
      for (const locale of ['fr', 'en'] as const) {
        const response: request.Response = await server().get(`/content/snapshot?locale=${locale}`);
        expect(ContentSnapshotSchema.parse(response.body).maintenance).toEqual({
          enabled: true,
          message: 'Retour à 14 h.',
        });
      }
      useCases.published.execute.mockResolvedValue(published());
      const off: request.Response = await server().get('/content/snapshot?locale=fr');
      expect(off.body.maintenance).toEqual({ enabled: false, message: '' });
    });

    it('serves the content in the requested locale, matching the contract', async (): Promise<void> => {
      useCases.published.execute.mockResolvedValue(published());
      const response: request.Response = await server().get('/content/snapshot?locale=en');
      expect(response.status).toBe(200);
      expect(response.headers['cache-control']).toBe('no-store');
      const snapshot: ContentSnapshot = ContentSnapshotSchema.parse(response.body);
      expect(snapshot).toMatchObject({ locale: 'en', revision: 4 });
      expect(snapshot.profile.heroIntro).toBe('Hello');

      // Untranslated text falls back to French.
      expect(snapshot.profile.facts[0]).toEqual({ label: 'Based in', value: 'Example Town' });
      expect(snapshot.timeline[0]).toMatchObject({ start: { year: 2021, month: 9 } });
      expect(snapshot.faq).toEqual([
        { id: 'remote-work', question: 'Do you work remotely?', answer: 'Oui.\nAussi sur site.' },
      ]);
      expect(snapshot.profile.links).toEqual([
        { kind: 'email', url: 'mailto:morgan@example.com', label: null },
        { kind: 'website', url: 'https://blog.example', label: 'Blog' },
      ]);
      // Dated in Paris time; the document of the requested locale.
      expect(snapshot.legal.notice).toEqual({
        updatedOn: '2026-11-04',
        document: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Text' }] }],
        },
      });
    });

    it('resolves the figures and the cover to their images', async (): Promise<void> => {
      useCases.published.execute.mockResolvedValue(published());
      const fr: ContentSnapshot = ContentSnapshotSchema.parse(
        (await server().get('/content/snapshot?locale=fr')).body,
      );
      const [libraryTrails] = fr.projects;
      expect(libraryTrails?.cover).toEqual({
        src: `/media/${COVER.id}.webp`,
        small: `/media/${COVER.id}-960.webp`,
        width: 2400,
        height: 1350,
        alt: 'Accueil de Library Trails',
      });
      expect(
        libraryTrails?.article.content.find((block): boolean => block.type === 'figure'),
      ).toEqual({
        type: 'figure',
        attrs: {
          kind: 'image',
          src: `/media/${FIGURE.id}.webp`,
          small: `/media/${FIGURE.id}-960.webp`,
          width: 1200,
          height: 900,
          alt: 'Écran des parcours de lecture',
          caption: 'Le catalogue de démonstration.',
        },
      });
      expect(libraryTrails?.article.content[0]).toEqual({
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: 'Contexte' }],
      });
      const en: ContentSnapshot = ContentSnapshotSchema.parse(
        (await server().get('/content/snapshot?locale=en')).body,
      );
      expect(en.projects[0]?.cover?.alt).toBe('Accueil de Library Trails');
      expect(en.projects[0]?.article.content).toHaveLength(3);
    });

    it('serves the search texts of the snapshot locale, null where none was written', async (): Promise<void> => {
      useCases.published.execute.mockResolvedValue(published());
      const fr: ContentSnapshot = ContentSnapshotSchema.parse(
        (await server().get('/content/snapshot?locale=fr')).body,
      );
      expect(fr.projects[0]?.seo).toEqual({
        title: 'Library Trails, parcours de lecture en Vue',
        description:
          'Interface Vue de démonstration pour explorer des parcours de lecture fictifs.',
        keywords: ['Vue', 'lecture accessible'],
      });
      const en: ContentSnapshot = ContentSnapshotSchema.parse(
        (await server().get('/content/snapshot?locale=en')).body,
      );
      // No fallback on the French values: the English page uses its own title and technologies.
      expect(en.projects[0]?.seo).toEqual({
        title: null,
        description: 'A demonstration Vue interface for exploring fictional reading trails.',
        keywords: [],
      });
    });

    it('leaves out a figure or a cover whose media is not stored', async (): Promise<void> => {
      useCases.published.execute.mockResolvedValue(published([]));
      const snapshot: ContentSnapshot = ContentSnapshotSchema.parse(
        (await server().get('/content/snapshot?locale=en')).body,
      );
      expect(snapshot.projects[0]?.cover).toBeNull();
      expect(snapshot.projects[0]?.article.content.map((block): string => block.type)).toEqual([
        'heading',
        'paragraph',
      ]);
    });

    it('rejects an unknown locale as problem+json', async (): Promise<void> => {
      const response: request.Response = await server().get('/content/snapshot?locale=de');
      expect(response.status).toBe(400);
      expect(response.headers['content-type']).toContain('application/problem+json');
      expect(response.body.errors[0].field).toBe('locale');
      expect(useCases.published.execute).not.toHaveBeenCalled();
    });
  });

  describe('administration', (): void => {
    it('requires an administrator token', async (): Promise<void> => {
      const response: request.Response = await server().get('/content/admin/projects');
      expect(response.status).toBe(401);
      expect(response.body.code).toBe('auth.unauthorized');
    });

    it('routes article queries to the article collection and rejects unknown kinds', async (): Promise<void> => {
      useCases.list.execute.mockResolvedValue({ version: 1, articles: [] });
      const response: request.Response = await admin(
        server().get('/content/admin/projects?kind=article'),
      );
      expect(response.status).toBe(200);
      expect(useCases.list.execute).toHaveBeenCalledWith('article');
      useCases.list.execute.mockClear();
      const invalid: request.Response = await admin(
        server().get('/content/admin/projects?kind=unknown'),
      );
      expect(invalid.status).toBe(400);
      expect(useCases.list.execute).not.toHaveBeenCalled();
    });

    it('lists the whole collection on the article path, ignoring a kind query', async (): Promise<void> => {
      useCases.list.execute.mockResolvedValue({
        version: 6,
        articles: [{ article: projectFromFixture(), media: [FIGURE, COVER] }],
      });
      const response: request.Response = await admin(
        server().get('/content/admin/articles?kind=article'),
      );
      expect(response.status).toBe(200);
      expect(response.headers['etag']).toBe('"6"');
      expect(AdminArticleListSchema.parse(response.body).version).toBe(6);
      // The article API reads every publication: the kind filter belongs to the legacy path.
      expect(useCases.list.execute).toHaveBeenCalledWith(undefined);
      expect(response.body).toMatchObject({
        totalItems: 1,
        // A project without taxonomy inherits the « Projets » category on the article API (D58).
        member: [
          { id: 'project-library-trails', version: 3, taxonomy: { category: { key: 'projects' } } },
        ],
      });
      useCases.list.execute.mockClear();
    });

    it('lists the projects with their version and media', async (): Promise<void> => {
      useCases.list.execute.mockResolvedValue({
        version: 6,
        articles: [{ article: projectFromFixture(), media: [FIGURE, COVER] }],
      });
      const response: request.Response = await admin(server().get('/content/admin/projects'));
      expect(response.status).toBe(200);
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.body).toMatchObject({
        totalItems: 1,
        member: [{ id: 'project-library-trails', version: 3, media: FIXTURE.media }],
      });
    });

    it('serves a project with its version as ETag, matching the fixture', async (): Promise<void> => {
      useCases.get.execute.mockResolvedValue({
        article: projectFromFixture(),
        media: [FIGURE, COVER],
      });
      const response: request.Response = await admin(
        server().get('/content/admin/projects/project-library-trails'),
      );
      expect(response.status).toBe(200);
      expect(response.headers['etag']).toBe('"3"');
      expect(AdminProjectDtoSchema.parse(response.body)).toEqual({
        ...AdminProjectDtoSchema.parse(FIXTURE),
        taxonomy: {
          category: { key: 'projects', label: { fr: 'Projets', en: 'Projects' } },
          tags: [],
        },
      });
      expect(useCases.get.execute).toHaveBeenCalledWith('project-library-trails', 'project');
    });

    it('creates a draft project and answers 201 with its ETag', async (): Promise<void> => {
      useCases.create.execute.mockResolvedValue({
        article: projectFromFixture(),
        version: 1,
        revision: null,
        media: [COVER, FIGURE],
      });
      const response: request.Response = await admin(
        server().post('/content/admin/projects').send(FIXTURE),
      );
      expect(response.status).toBe(201);
      expect(response.headers['etag']).toBe('"1"');
      const [revision] = useCases.create.execute.mock.calls[0] ?? [];
      expect(revision?.title.en).toBe('Library Trails');
      expect(revision?.cover).toEqual({
        media: COVER.id,
        alt: { fr: 'Accueil de Library Trails' },
      });
    });

    it('rejects a malformed creation (400) before reaching the use case', async (): Promise<void> => {
      const response: request.Response = await admin(
        server()
          .post('/content/admin/projects')
          .send({ ...FIXTURE, title: { fr: '' } }),
      );
      expect(response.status).toBe(400);
      expect(useCases.create.execute).not.toHaveBeenCalled();
    });

    it('revises a project with the version read, and returns the new ETag', async (): Promise<void> => {
      useCases.revise.execute.mockResolvedValue({
        article: projectFromFixture(),
        version: 4,
        revision: 5,
        media: [COVER, FIGURE],
      });
      const response: request.Response = await admin(
        server()
          .put('/content/admin/projects/project-library-trails')
          .set('if-match', '"3"')
          .send(FIXTURE),
      );
      expect(response.status).toBe(200);
      expect(response.headers['etag']).toBe('"4"');
      expect(response.body.version).toBe(4);
      const [id, version, revision] = useCases.revise.execute.mock.calls[0] ?? [];
      expect([id, version]).toEqual(['project-library-trails', 3]);
      expect(revision?.title.en).toBe('Library Trails');
      expect(revision?.cover).toEqual({
        media: COVER.id,
        alt: { fr: 'Accueil de Library Trails' },
      });
      expect(revision?.article.en?.mediaIds()).toEqual([FIGURE.id]);
    });

    it('passes the trimmed search texts to the use case and returns them', async (): Promise<void> => {
      useCases.revise.execute.mockImplementation(
        async (
          _id: string,
          version: number,
          revision: ArticleRevision,
        ): Promise<Awaited<ReturnType<ReviseArticle['execute']>>> => {
          const project: Article = projectFromFixture(version);
          project.revise(revision, ['fr']);
          return { article: project, version: version + 1, revision: null, media: [COVER, FIGURE] };
        },
      );
      const seo: ProjectRevisionRequest['seo'] = {
        title: { fr: '  Library Trails, en bref  ', en: 'Library Trails in short' },
        description: { fr: '   ' },
        keywords: { fr: [' Flutter ', 'suivi de séries'], en: [] },
      };
      const response: request.Response = await admin(
        server()
          .put('/content/admin/projects/project-library-trails')
          .set('if-match', '"3"')
          .send({ ...FIXTURE, seo }),
      );
      expect(response.status).toBe(200);
      expect(AdminProjectDtoSchema.parse(response.body).seo).toEqual({
        title: { fr: 'Library Trails, en bref', en: 'Library Trails in short' },
        description: {},
        keywords: { fr: ['Flutter', 'suivi de séries'] },
      });
      const [, , revision] = useCases.revise.execute.mock.calls[0] ?? [];
      expect(revision?.seo.in('en')).toEqual({
        title: 'Library Trails in short',
        description: null,
        keywords: [],
      });
      expect(revision?.seo.in('fr').keywords).toEqual(['Flutter', 'suivi de séries']);
    });

    it('rejects duplicate or too short keywords (400) with their field', async (): Promise<void> => {
      const response: request.Response = await admin(
        server()
          .put('/content/admin/projects/project-library-trails')
          .set('if-match', '"3"')
          .send({
            ...FIXTURE,
            seo: {
              title: {},
              description: {},
              keywords: { fr: ['Flutter', 'flutter'], en: ['x'] },
            },
          }),
      );
      expect(response.status).toBe(400);
      expect(response.body.code).toBe('request.invalid');
      expect(
        response.body.errors.map((error: { field: string }): string => error.field).sort(),
      ).toEqual(['seo.keywords.en.0', 'seo.keywords.fr']);
      expect(useCases.revise.execute).not.toHaveBeenCalled();
    });

    it('rejects a search title above the limit (400) with its field', async (): Promise<void> => {
      const response: request.Response = await admin(
        server()
          .put('/content/admin/projects/project-library-trails')
          .set('if-match', '"3"')
          .send({
            ...FIXTURE,
            seo: {
              title: { fr: 'a'.repeat(PROJECT_SEO_LIMITS.title + 1) },
              description: { en: 'b'.repeat(PROJECT_SEO_LIMITS.description + 1) },
              keywords: { fr: [] },
            },
          }),
      );
      expect(response.status).toBe(400);
      expect(response.headers['content-type']).toContain('application/problem+json');
      expect(response.body.code).toBe('request.invalid');
      expect(
        response.body.errors.map((error: { field: string }): string => error.field).sort(),
      ).toEqual(['seo.description.en', 'seo.title.fr']);
      expect(useCases.revise.execute).not.toHaveBeenCalled();
    });

    it('answers a revision referencing unknown media with 422 and their ids', async (): Promise<void> => {
      useCases.revise.execute.mockRejectedValue(new MediaNotFoundError([COVER.id]));
      const response: request.Response = await admin(
        server()
          .put('/content/admin/projects/project-library-trails')
          .set('if-match', '"3"')
          .send(FIXTURE),
      );
      expect(response.status).toBe(422);
      expect(response.headers['content-type']).toContain('application/problem+json');
      expect(response.body).toMatchObject({ code: 'content.media-not-found', details: [COVER.id] });
    });

    it('requires If-Match before any change (428)', async (): Promise<void> => {
      const response: request.Response = await admin(
        server().post('/content/admin/projects/project-library-trails/publish'),
      );
      expect(response.status).toBe(428);
      expect(response.body.code).toBe('request.precondition-required');
      expect(useCases.publish.execute).not.toHaveBeenCalled();
    });

    it('rejects a malformed revision (400) before reaching the use case', async (): Promise<void> => {
      const response: request.Response = await admin(
        server()
          .put('/content/admin/projects/project-library-trails')
          .set('if-match', '"3"')
          .send({ ...FIXTURE, techs: ['Vue.js'] }),
      );
      expect(response.status).toBe(400);
      expect(response.body.errors[0].field).toBe('techs.0');
      expect(useCases.revise.execute).not.toHaveBeenCalled();
    });

    it.each([
      ['publish', 'publish'],
      ['unpublish', 'unpublish'],
    ] as const)('%ss with optimistic locking', async (path, useCase): Promise<void> => {
      useCases[useCase].execute.mockResolvedValue({
        article: projectFromFixture(),
        version: 8,
        revision: 9,
        media: [],
      });
      const response: request.Response = await admin(
        server()
          .post(`/content/admin/projects/project-library-trails/${path}`)
          .set('if-match', 'W/"7"'),
      );
      expect(response.status).toBe(200);
      expect(response.headers['etag']).toBe('"8"');
      expect(response.body.media).toEqual([]);
      expect(useCases[useCase].execute).toHaveBeenCalledWith(
        'project-library-trails',
        7,
        'project',
      );
    });

    it.each([
      [new VersionMismatchError(), 412, 'content.version-mismatch'],
      [new NotFoundError('Article'), 404, 'content.not-found'],
      [
        new DomainError('content.project-incomplete', 'Incomplete.', ['title.en']),
        422,
        'content.project-incomplete',
      ],
    ])('maps %s to problem+json', async (error, status, code): Promise<void> => {
      useCases.publish.execute.mockRejectedValue(error);
      const response: request.Response = await admin(
        server()
          .post('/content/admin/projects/project-library-trails/publish')
          .set('if-match', '"1"'),
      );
      expect(response.status).toBe(status);
      expect(response.headers['content-type']).toContain('application/problem+json');
      expect(response.body.code).toBe(code);
    });
  });

  describe('order, copy and deletion', (): void => {
    const path: string = '/content/admin/articles/project-library-trails';

    it('refuses every action without a token', async (): Promise<void> => {
      for (const call of [
        (): request.Test => server().put('/content/admin/articles/order').send({ ids: [] }),
        (): request.Test => server().post(`${path}/duplicate`),
        (): request.Test => server().delete(path),
        (): request.Test => server().get(`${path}/preview?locale=fr`),
      ]) {
        expect((await call()).status).toBe(401);
      }
    });

    it('reorders with the list version, never taking "order" for an identifier', async (): Promise<void> => {
      useCases.reorder.execute.mockResolvedValue({
        version: 7,
        revision: 9,
        articles: [{ article: projectFromFixture(), media: [FIGURE, COVER] }],
      });
      const response: request.Response = await admin(
        server()
          .put('/content/admin/articles/order')
          .set('if-match', '"6"')
          .send({ ids: ['project-library-trails'] }),
      );
      expect(response.status).toBe(200);
      expect(response.headers['etag']).toBe('"7"');
      expect(AdminArticleListSchema.parse(response.body)).toMatchObject({
        version: 7,
        totalItems: 1,
        member: [{ id: 'project-library-trails', version: 3 }],
      });
      expect(response.body).not.toHaveProperty('revision');
      expect(useCases.reorder.execute).toHaveBeenCalledWith(6, ['project-library-trails']);
      expect(useCases.revise.execute).not.toHaveBeenCalled();
    });

    it('refuses an order without precondition, repeated or incomplete', async (): Promise<void> => {
      const put = (ids: string[]): request.Test =>
        admin(server().put('/content/admin/articles/order')).send({ ids });
      expect((await put(['a'])).status).toBe(428);
      const repeated: request.Response = await put(['a', 'a']).set('if-match', '"6"');
      expect(repeated.status).toBe(400);
      expect(repeated.body.errors[0].field).toBe('ids');
      expect(useCases.reorder.execute).not.toHaveBeenCalled();
      useCases.reorder.execute.mockRejectedValue(
        new DomainError('content.article-order-invalid', 'Incomplete.', ['ids']),
      );
      const incomplete: request.Response = await put(['a']).set('if-match', '"6"');
      expect(incomplete.status).toBe(422);
      expect(incomplete.body).toMatchObject({
        code: 'content.article-order-invalid',
        errors: [{ field: 'ids' }],
      });
    });

    it('copies an article without precondition and answers the new draft (201)', async (): Promise<void> => {
      useCases.duplicate.execute.mockResolvedValue({
        article: Article.rehydrate({
          ...projectFromFixture(1).snapshot(),
          id: 'copy',
          status: 'draft',
        }),
        version: 1,
        revision: null,
        media: [COVER, FIGURE],
      });
      const response: request.Response = await admin(server().post(`${path}/duplicate`));
      expect(response.status).toBe(201);
      expect(response.headers['etag']).toBe('"1"');
      expect(response.body).toMatchObject({ id: 'copy', status: 'draft', media: FIXTURE.media });
      expect(useCases.duplicate.execute).toHaveBeenCalledWith('project-library-trails', undefined);
    });

    it('deletes with the article version and answers 204', async (): Promise<void> => {
      useCases.remove.execute.mockResolvedValue({ version: 8 });
      expect((await admin(server().delete(path))).status).toBe(428);
      expect(useCases.remove.execute).not.toHaveBeenCalled();
      const response: request.Response = await admin(server().delete(path)).set('if-match', '"3"');
      expect(response.status).toBe(204);
      expect(response.text).toBe('');
      expect(useCases.remove.execute).toHaveBeenCalledWith('project-library-trails', 3, undefined);
    });

    it('refuses the deletion of a published article (409)', async (): Promise<void> => {
      useCases.remove.execute.mockRejectedValue(new ArticlePublishedError());
      const response: request.Response = await admin(server().delete(path)).set('if-match', '"3"');
      expect(response.status).toBe(409);
      expect(response.headers['content-type']).toContain('application/problem+json');
      expect(response.body.code).toBe('content.article-published');
    });

    it('answers a figure showing a document with 422 and its language', async (): Promise<void> => {
      useCases.revise.execute.mockRejectedValue(new FigureNotVisualError(['article.fr.figures']));
      const response: request.Response = await admin(
        server().put(path).set('if-match', '"3"').send(FIXTURE),
      );
      expect(response.status).toBe(422);
      expect(response.body).toMatchObject({
        code: 'content.figure-not-visual',
        details: ['article.fr.figures'],
      });
    });
  });

  describe('preview', (): void => {
    const preview = (query: string): request.Test =>
      admin(server().get(`/content/admin/articles/project-library-trails/preview${query}`));

    it('shows the stored version exactly as the snapshot publishes it', async (): Promise<void> => {
      useCases.get.execute.mockResolvedValue({
        article: projectFromFixture(),
        media: [FIGURE, COVER],
      });
      for (const locale of ['fr', 'en'] as const) {
        const response: request.Response = await preview(`?locale=${locale}`);
        expect(response.status).toBe(200);
        expect(response.headers['cache-control']).toBe('no-store');
        expect(response.body).toEqual((await toContentSnapshot(published(), locale)).projects[0]);
      }
    });

    it('shows a French-only draft in English, under an empty category', async (): Promise<void> => {
      useCases.get.execute.mockResolvedValue({
        article: Article.rehydrate({
          ...projectFromFixture().snapshot(),
          kind: 'article',
          status: 'draft',
          title: t('Brouillon'),
          taxonomy: { category: null, tags: [] },
          techs: [],
          article: {
            fr: ArticleDocument.of('article.fr', {
              type: 'doc',
              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Texte' }] }],
            }),
          },
          cover: null,
        }),
        media: [],
      });
      const draft: ArticlePreviewDto = ArticlePreviewDtoSchema.parse(
        (await preview('?locale=en')).body,
      );
      expect(draft).toMatchObject({
        title: 'Brouillon',
        cover: null,
        taxonomy: { category: { label: '' }, tags: [] },
        article: { content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Texte' }] }] },
      });
    });

    it('reads an empty English document or alternative text as missing', async (): Promise<void> => {
      const { article, cover } = projectFromFixture().snapshot();
      const drafted = (en: ArticleDocument | undefined, alt: string): void => {
        useCases.get.execute.mockResolvedValue({
          article: Article.rehydrate({
            ...projectFromFixture().snapshot(),
            status: 'draft',
            article: en === undefined ? { fr: article.fr } : { fr: article.fr, en },
            cover: cover === null ? null : { media: cover.media, alt: { fr: 'Accueil', en: alt } },
          }),
          media: [FIGURE, COVER],
        });
      };
      drafted(undefined, 'Accueil');
      const missing: unknown = (await preview('?locale=en')).body;
      drafted(
        ArticleDocument.of('article.en', { type: 'doc', content: [{ type: 'paragraph' }] }),
        '',
      );
      expect((await preview('?locale=en')).body).toEqual(missing);
    });

    it('requires a known locale and an existing article', async (): Promise<void> => {
      for (const query of ['', '?locale=de']) {
        const response: request.Response = await preview(query);
        expect(response.status).toBe(400);
        expect(response.body.errors[0].field).toBe('locale');
      }
      useCases.get.execute.mockRejectedValue(new NotFoundError('Article'));
      expect((await preview('?locale=fr')).status).toBe(404);
    });
  });

  describe('media upload', (): void => {
    const upload = (): request.Test => server().post('/content/admin/media');
    const png: Buffer = Buffer.from('fake image bytes');

    it('stores the file and answers 201 with the media', async (): Promise<void> => {
      useCases.upload.execute.mockResolvedValue(COVER);
      const response: request.Response = await admin(upload()).attach('file', png, 'photo.png');
      expect(response.status).toBe(201);
      expect(response.headers['cache-control']).toBe('no-store');
      expect(MediaDtoSchema.parse(response.body)).toEqual(FIXTURE.media[0]);
      const [bytes] = useCases.upload.execute.mock.calls[0] ?? [];
      expect(Buffer.from(bytes ?? []).toString()).toBe('fake image bytes');
    });

    it('returns the address of a stored document, which has no size in pixels', async (): Promise<void> => {
      useCases.upload.execute.mockResolvedValue({
        ...COVER,
        kind: 'document',
        width: 0,
        height: 0,
        hasSmall: false,
      });
      const response: request.Response = await admin(upload()).attach('file', png, 'cv.pdf');
      expect(response.status).toBe(201);
      expect(MediaDtoSchema.parse(response.body)).toEqual({
        id: COVER.id,
        kind: 'document',
        src: `/media/${COVER.id}.pdf`,
        width: 0,
        height: 0,
        bytes: COVER.bytes,
      });
    });

    it('refuses an anonymous upload before reading it', async (): Promise<void> => {
      const intercept: ReturnType<typeof vi.spyOn> = vi.spyOn(
        MediaUploadInterceptor.prototype,
        'intercept',
      );
      const response: request.Response = await upload().attach('file', png, 'photo.png');
      expect(response.status).toBe(401);
      expect(response.headers['content-type']).toContain('application/problem+json');
      expect(intercept).not.toHaveBeenCalled();
      expect(useCases.upload.execute).not.toHaveBeenCalled();
      intercept.mockRestore();
    });

    it('answers 413 for a file above 50 MiB, the video limit', async (): Promise<void> => {
      const response: request.Response = await admin(upload()).attach(
        'file',
        Buffer.alloc(50 * 1024 * 1024 + 1),
        'huge.png',
      );
      expect(response.status).toBe(413);
      expect(response.headers['content-type']).toContain('application/problem+json');
      expect(response.body.code).toBe('content.media-too-large');
      expect(useCases.upload.execute).not.toHaveBeenCalled();
    });

    it('answers 415 for a file the processor refuses', async (): Promise<void> => {
      useCases.upload.execute.mockRejectedValue(new UnsupportedMediaError());
      const response: request.Response = await admin(upload()).attach('file', png, 'image.svg');
      expect(response.status).toBe(415);
      expect(response.headers['content-type']).toContain('application/problem+json');
      expect(response.body.code).toBe('content.media-unsupported');
    });

    it.each([
      ['no body', (call: request.Test): request.Test => call],
      ['a JSON body', (call: request.Test): request.Test => call.send({ file: 'x' })],
      [
        'another field name',
        (call: request.Test): request.Test => call.attach('image', png, 'a.png'),
      ],
      [
        'an extra text field',
        (call: request.Test): request.Test => call.field('alt', 'x').attach('file', png, 'a.png'),
      ],
      [
        'two files',
        (call: request.Test): request.Test =>
          call.attach('file', png, 'a.png').attach('file', png, 'b.png'),
      ],
    ])('answers 400 for %s', async (_label, send): Promise<void> => {
      const response: request.Response = await send(admin(upload()));
      expect(response.status).toBe(400);
      expect(response.headers['content-type']).toContain('application/problem+json');
      expect(response.body.code).toBe('content.media-missing');
      expect(useCases.upload.execute).not.toHaveBeenCalled();
    });

    it('lets other upload failures through', async (): Promise<void> => {
      vi.spyOn(Logger.prototype, 'error').mockImplementation((): undefined => undefined);
      useCases.upload.execute.mockRejectedValue(new MediaTooLargeError());
      const tooLarge: request.Response = await admin(upload()).attach('file', png, 'a.png');
      expect(tooLarge.status).toBe(413);
      useCases.upload.execute.mockRejectedValue(new MediaMissingError('The file is empty.'));
      const empty: request.Response = await admin(upload()).attach('file', png, 'a.png');
      expect(empty.body).toMatchObject({ status: 400, title: 'The file is empty.' });
      vi.restoreAllMocks();
    });
  });
});

describe('toAdminArticleDto, toArticleRevision and contentProblemMapper', (): void => {
  it('lists the fields missing before publication', (): void => {
    const draft: Article = Article.rehydrate({
      ...projectFromFixture().snapshot(),
      title: t('Library Trails'),
      status: 'draft',
    });
    expect(toAdminArticleDto(draft, []).missing).toEqual(['title.en', 'cover.alt.en']);
    expect(toAdminArticleDto(draft, []).media).toEqual([]);
  });

  it('keeps a missing translation absent in the revision, and maps a project without cover', (): void => {
    const revision: ArticleRevision = toArticleRevision(
      ProjectRevisionRequestSchema.parse({
        ...FIXTURE,
        title: { fr: 'Library Trails' },
        article: { fr: FIXTURE.article.fr },
        cover: { media: COVER.id, alt: { fr: 'Accueil', en: 'Home' } },
      }),
    );
    expect(revision.title.toProps()).toEqual({ fr: 'Library Trails' });
    expect(revision.article.en).toBeUndefined();
    expect(revision.cover?.alt).toEqual({ fr: 'Accueil', en: 'Home' });
    const withoutCover: Article = Article.rehydrate({
      ...projectFromFixture().snapshot(),
      ...revision,
      techs: revision.techs ?? [],
      cover: null,
    });
    expect(toAdminArticleDto(withoutCover, [FIGURE])).toMatchObject({
      cover: null,
      article: { fr: { type: 'doc' } },
      media: [{ id: FIGURE.id }],
    });
    expect(toAdminArticleDto(withoutCover, []).article).not.toHaveProperty('en');
  });

  it('carries the phone capture of a cover both ways and reports its missing text', (): void => {
    const cover: ProjectRevisionRequest['cover'] = {
      media: COVER.id,
      alt: { fr: 'Accueil', en: 'Home' },
      phone: { media: FIGURE.id, alt: { fr: 'Mobile' } },
    };
    const revision: ArticleRevision = toArticleRevision(
      ProjectRevisionRequestSchema.parse({ ...FIXTURE, cover }),
    );
    expect(revision.cover).toEqual(cover);
    const project: Article = Article.rehydrate({
      ...projectFromFixture().snapshot(),
      status: 'draft',
      cover: revision.cover,
    });
    const dto: AdminArticleDto = toAdminArticleDto(project, [FIGURE, COVER]);
    expect(dto.cover).toEqual(cover);
    expect(dto.missing).toEqual(['cover.phone.alt.en']);
    expect(dto.media.map((media): string => media.id)).toEqual([COVER.id, FIGURE.id]);
    expect(
      toArticleRevision(
        ProjectRevisionRequestSchema.parse({ ...FIXTURE, cover: { ...cover, phone: null } }),
      ).cover,
    ).not.toHaveProperty('phone');
  });

  it('presents a translated cover and keeps a cleared one cleared', (): void => {
    const translated: Article = Article.rehydrate({
      ...projectFromFixture().snapshot(),
      cover: { media: COVER.id, alt: { fr: 'Accueil', en: 'Home' } },
    });
    expect(toAdminArticleDto(translated, [COVER]).cover).toEqual({
      media: COVER.id,
      alt: { fr: 'Accueil', en: 'Home' },
    });
    expect(
      toArticleRevision(ProjectRevisionRequestSchema.parse({ ...FIXTURE, cover: null })).cover,
    ).toBeNull();
  });

  it('leaves unknown errors to the filter', (): void => {
    expect(contentProblemMapper(new Error('other'))).toBeNull();
  });

  it('carries the taxonomy and the English keywords of an article both ways', (): void => {
    const request: ArticleRevisionRequest = ArticleRevisionRequestSchema.parse({
      ...FIXTURE,
      taxonomy: {
        category: { key: 'notes', label: { fr: 'Notes', en: 'Notes' } },
        tags: [{ key: 'angular', label: { fr: 'Angular' } }],
      },
      seo: {
        ...FIXTURE.seo,
        keywords: { fr: ['lecture'], en: ['reading'] },
      },
    });
    const revision: ArticleRevision = toArticleRevision(request);
    expect(revision.taxonomy?.category?.label.toProps()).toEqual({ fr: 'Notes', en: 'Notes' });
    expect(revision.taxonomy?.tags[0]?.label.toProps()).toEqual({ fr: 'Angular' });
    const article: Article = Article.rehydrate({
      ...projectFromFixture().snapshot(),
      ...revision,
      techs: revision.techs ?? [],
      kind: 'article',
    });
    const dto: AdminArticleDto = toAdminArticleDto(article, []);
    expect(dto.kind).toBe('article');
    expect(dto.taxonomy.category).toEqual({ key: 'notes', label: { fr: 'Notes', en: 'Notes' } });
    // The stored tags come first; the fixture's legacy technologies follow.
    expect(dto.taxonomy.tags[0]).toEqual({ key: 'angular', label: { fr: 'Angular' } });
    expect(dto.seo.keywords).toEqual({ fr: ['lecture'], en: ['reading'] });
  });

  it('keeps a project without category or English keywords, and a revision without taxonomy', (): void => {
    const uncategorized: ArticleRevision = toArticleRevision(
      ArticleRevisionRequestSchema.parse({
        ...FIXTURE,
        taxonomy: { category: null, tags: [] },
        seo: { ...FIXTURE.seo, keywords: { fr: [] } },
      }),
    );
    expect(uncategorized.taxonomy).toEqual({ category: null, tags: [] });
    const project: Article = Article.rehydrate({
      ...projectFromFixture().snapshot(),
      ...uncategorized,
      techs: uncategorized.techs ?? [],
    });
    const dto: AdminArticleDto = toAdminArticleDto(project, []);
    expect(dto).not.toHaveProperty('kind');
    expect(dto.taxonomy.category).toBeNull();
    expect(dto.seo.keywords).toEqual({ fr: [] });
    expect(toArticleRevision(ProjectRevisionRequestSchema.parse(FIXTURE)).taxonomy).toBeUndefined();
  });
});

describe('toContentSnapshot', (): void => {
  it('publishes the phone capture inside the cover, never without it', async (): Promise<void> => {
    const phone: MediaRecord = { ...FIGURE, width: 780, height: 1688, hasSmall: false };
    const project: Article = Article.rehydrate({
      ...projectFromFixture().snapshot(),
      cover: {
        media: COVER.id,
        alt: { fr: 'Accueil', en: 'Home' },
        phone: { media: phone.id, alt: { fr: 'Accueil sur mobile', en: 'Home on a phone' } },
      },
    });
    const cover = async (
      media: readonly MediaRecord[],
      locale: 'fr' | 'en' = 'fr',
    ): Promise<ContentSnapshot['projects'][number]['cover'] | undefined> =>
      (await toContentSnapshot({ ...published(media), articles: [project] }, locale)).projects[0]
        ?.cover;
    expect((await cover([COVER, phone]))?.phone).toEqual({
      src: `/media/${phone.id}.webp`,
      small: null,
      width: 780,
      height: 1688,
      alt: 'Accueil sur mobile',
    });
    expect((await cover([COVER, phone], 'en'))?.phone?.alt).toBe('Home on a phone');
    expect(await cover([COVER])).not.toHaveProperty('phone');
    expect(await cover([phone])).toBeNull();
  });

  it('publishes the logo of a timeline entry, never a null one nor one without its media', async (): Promise<void> => {
    const logo: MediaRecord = { ...FIGURE, width: 256, height: 256, hasSmall: false };
    const entryWith = async (
      media: readonly MediaRecord[],
      id: string | null = logo.id,
    ): Promise<ContentSnapshot['timeline'][number] | undefined> =>
      (
        await toContentSnapshot(
          {
            ...published(media),
            timeline: published(media).timeline.map((entry: TimelineEntry): TimelineEntry =>
              TimelineEntry.rehydrate({ ...entry.snapshot(), logo: id }),
            ),
          },
          'fr',
        )
      ).timeline[0];
    expect((await entryWith([logo]))?.logo).toEqual({
      src: `/media/${logo.id}.webp`,
      small: null,
      width: 256,
      height: 256,
    });
    expect(await entryWith([COVER])).not.toHaveProperty('logo');
    expect(await entryWith([logo], null)).not.toHaveProperty('logo');
  });

  it('publishes the site settings, the availability ending with its last day in Paris', async (): Promise<void> => {
    const settings: SiteSettings = SiteSettings.rehydrate({
      ...SiteSettings.initial().snapshot(),
      socialImage: COVER.id,
      availability: { text: { fr: 'Disponible', en: 'Available' }, until: '2027-03-31' },
    });
    const site = async (now: string): Promise<ContentSnapshot['site']> =>
      (await toContentSnapshot({ ...published(), settings }, 'en', new Date(now))).site;
    expect((await site('2027-03-31T21:59:59Z')).availability).toBe('Available');
    // 00:00 on 1 April in Paris.
    expect((await site('2027-03-31T22:00:00Z')).availability).toBeNull();
    expect((await site('2027-03-31T22:00:00Z')).socialImage?.src).toBe(`/media/${COVER.id}.webp`);
  });

  it('falls back to the French document and keeps a document of missing figures valid', async (): Promise<void> => {
    const french: Article = Article.rehydrate({
      ...projectFromFixture().snapshot(),
      article: {
        fr: ArticleDocument.of('article.fr', {
          type: 'doc',
          content: [{ type: 'figure', attrs: { media: FIGURE.id, alt: 'Écran', caption: '' } }],
        }),
      },
      cover: { media: COVER.id, alt: { fr: 'Accueil', en: 'Home' } },
    });
    const small: MediaRecord = { ...COVER, width: 900, hasSmall: false };
    const snapshot: ContentSnapshot = await toContentSnapshot(
      { ...published([small]), articles: [french] },
      'en',
    );
    expect(snapshot.projects[0]?.article).toEqual({
      type: 'doc',
      content: [{ type: 'paragraph' }],
    });
    expect(snapshot.projects[0]?.cover).toEqual({
      src: `/media/${COVER.id}.webp`,
      small: null,
      width: 900,
      height: 1350,
      alt: 'Home',
    });
  });

  it('publishes an architecture block as its drawing, and as code when it cannot be drawn', async (): Promise<void> => {
    const code = (text: string): ArticleBlock => ({
      type: 'codeBlock',
      attrs: { language: 'architecture' },
      content: [{ type: 'text', text }],
    });
    const drawn: string = 'description: Un service.\na: A';
    const project: Article = Article.rehydrate({
      ...projectFromFixture().snapshot(),
      article: {
        fr: ArticleDocument.of('article.fr', { type: 'doc', content: [code(drawn), code('a ->')] }),
      },
    });
    const snapshot: ContentSnapshot = await toContentSnapshot(
      { ...published(), articles: [project] },
      'fr',
    );
    expect(snapshot.projects[0]?.article.content).toEqual([
      expect.objectContaining({
        type: 'architecture',
        source: drawn,
        description: 'Un service.',
        nodes: [expect.objectContaining({ label: 'A' })],
      }),
      code('a ->'),
    ]);
  });
});

describe('MediaUploadInterceptor', (): void => {
  it('lets an error other than a Multer limit through', async (): Promise<void> => {
    const interceptor: MediaUploadInterceptor = new MediaUploadInterceptor();
    const failure: Error = new Error('stream destroyed');
    Reflect.set(interceptor, 'files', { intercept: (): Promise<never> => Promise.reject(failure) });
    await expect(interceptor.intercept({} as ExecutionContext, { handle: vi.fn() })).rejects.toBe(
      failure,
    );
  });
});

describe('SiteBuildJobs', (): void => {
  const run: Mock<DispatchSiteBuild['execute']> = vi.fn<DispatchSiteBuild['execute']>();
  const jobs: SiteBuildJobs = new SiteBuildJobs({ execute: run } as unknown as DispatchSiteBuild);

  beforeEach((): void => {
    run.mockReset();
    vi.spyOn(Logger.prototype, 'log').mockImplementation((): undefined => undefined);
    vi.spyOn(Logger.prototype, 'warn').mockImplementation((): undefined => undefined);
  });

  afterEach((): void => {
    vi.restoreAllMocks();
  });

  it('logs a triggered rebuild, and nothing when there is none', async (): Promise<void> => {
    run.mockResolvedValueOnce({ dispatched: 4 }).mockResolvedValueOnce({ dispatched: null });
    await jobs.dispatchPending();
    await jobs.dispatchPending();
    expect(Logger.prototype.log).toHaveBeenCalledOnce();
    expect(Logger.prototype.log).toHaveBeenCalledWith('Site rebuild triggered (revision 4)');
  });

  it('keeps running after a failure, one run at a time', async (): Promise<void> => {
    let release: () => void = (): undefined => undefined;
    run.mockImplementationOnce(
      (): Promise<{ dispatched: number | null }> =>
        new Promise<{ dispatched: number | null }>(
          (
            _resolve: (
              value: { dispatched: number | null } | PromiseLike<{ dispatched: number | null }>,
            ) => void,
            reject,
          ): (() => void) => (release = (): void => reject(new Error('GitHub 502'))),
        ),
    );
    const first: Promise<void> = jobs.dispatchPending();
    await jobs.dispatchPending();
    expect(run).toHaveBeenCalledOnce();
    release();
    await first;
    expect(Logger.prototype.warn).toHaveBeenCalledWith(expect.stringContaining('GitHub 502'));
    run.mockResolvedValueOnce({ dispatched: null });
    await jobs.dispatchPending();
    expect(run).toHaveBeenCalledTimes(2);
  });
});

describe('MediaPurgeJobs', (): void => {
  const run: Mock<PurgeMedia['execute']> = vi.fn<PurgeMedia['execute']>();
  const jobs: MediaPurgeJobs = new MediaPurgeJobs({ execute: run } as unknown as PurgeMedia);

  beforeEach((): void => {
    run.mockReset();
    vi.spyOn(Logger.prototype, 'log').mockImplementation((): undefined => undefined);
    vi.spyOn(Logger.prototype, 'error').mockImplementation((): undefined => undefined);
  });

  afterEach((): void => {
    vi.restoreAllMocks();
  });

  it('logs the purged media only when there are some, and survives a failure', async (): Promise<void> => {
    run
      .mockResolvedValueOnce({ purged: [] })
      .mockResolvedValueOnce({ purged: ['a', 'b'] })
      .mockRejectedValueOnce(new Error('disk full'))
      .mockRejectedValueOnce('down');
    await jobs.purgeUnlinked();
    await jobs.purgeUnlinked();
    await jobs.purgeUnlinked();
    await jobs.purgeUnlinked();
    expect(Logger.prototype.log).toHaveBeenCalledExactlyOnceWith(
      'Media purge: 2 media deleted (a, b)',
    );
    expect(Logger.prototype.error).toHaveBeenCalledWith(expect.stringContaining('disk full'));
    expect(Logger.prototype.error).toHaveBeenCalledWith('down');
  });
});

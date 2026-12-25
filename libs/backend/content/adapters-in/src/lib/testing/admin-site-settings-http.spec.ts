import type { INestApplication } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test, type TestingModule } from '@nestjs/testing';
import { readFileSync } from 'node:fs';
import type { Server } from 'node:http';
import { AdminAuthModule } from '@vfortin/backend-auth';
import { PROBLEM_MAPPER, ProblemDetailsFilter } from '@vfortin/backend-http';
import {
  type AdminSiteSettingsView,
  CoverNotImageError,
  CvNotDocumentError,
  GetAdminSiteSettings,
  MediaNotFoundError,
  ReviseSiteSettings,
  VersionMismatchError,
} from '@vfortin/content-application';
import {
  type AdminSiteSettingsDto,
  AdminSiteSettingsDtoSchema,
  type SiteSettingsRequest,
} from '@vfortin/content-contracts';
import { InvalidValueError, SiteSettings } from '@vfortin/content-domain';
import { type JWK, SignJWT, exportJWK, generateKeyPair } from 'jose';
import request from 'supertest';
import { AdminSiteSettingsController } from '@internal/content-adapters-in/lib/http/controllers/admin-site-settings/admin-site-settings.controller';
import { contentProblemMapper } from '@internal/content-adapters-in/lib/http/mappers/content-problem/content-problem.mapper';

/**
 * Constant ISSUER
 *
 * @description
 * Issuer of the test access token.
 */
const ISSUER: string = 'https://exemple.fr/api/auth';

/**
 * Constant FIXTURE
 *
 * @description
 * Administration document shared with the contract specs and the admin screen.
 */
const FIXTURE: AdminSiteSettingsDto = JSON.parse(
  readFileSync(
    new URL(
      '../../../../../../contracts/content/src/lib/testing/admin-site-settings.fixture.json',
      import.meta.url,
    ),
    'utf8',
  ),
) as AdminSiteSettingsDto;

/**
 * Constant BODY
 *
 * @description
 * Revision request of the fixture.
 */
const BODY: SiteSettingsRequest = {
  sections: FIXTURE.sections,
  copy: FIXTURE.copy,
  heroTechs: FIXTURE.heroTechs,
  socialImage: FIXTURE.socialImage,
  cv: FIXTURE.cv,
  availability: FIXTURE.availability,
};

/**
 * Function view
 *
 * @description
 * Settings of the fixture at the supplied version, with their stored media.
 *
 * @param {number} version - Version.
 * @returns {AdminSiteSettingsView} Settings and media.
 */
function view(version: number): AdminSiteSettingsView {
  return {
    settings: SiteSettings.rehydrate({ ...BODY, version }),
    media: [
      {
        id: FIXTURE.media[0]?.id ?? '',
        kind: 'image',
        width: 1200,
        height: 630,
        bytes: FIXTURE.media[0]?.bytes ?? 0,
        sha256: 'card',
        hasSmall: false,
        createdAt: new Date(0),
        unlinkedAt: null,
      },
      {
        id: FIXTURE.cv.fr ?? '',
        kind: 'document',
        width: 0,
        height: 0,
        bytes: FIXTURE.media[1]?.bytes ?? 0,
        sha256: 'cv',
        hasSmall: false,
        createdAt: new Date(0),
        unlinkedAt: null,
      },
    ],
  };
}

describe('AdminSiteSettingsController', (): void => {
  let app: INestApplication<Server>;
  let token: string;
  const useCases = {
    get: { execute: vi.fn<GetAdminSiteSettings['execute']>() },
    revise: { execute: vi.fn<ReviseSiteSettings['execute']>() },
  } satisfies {
    get: Pick<GetAdminSiteSettings, 'execute'>;
    revise: Pick<ReviseSiteSettings, 'execute'>;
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
      controllers: [AdminSiteSettingsController],
      providers: [
        { provide: GetAdminSiteSettings, useValue: useCases.get },
        { provide: ReviseSiteSettings, useValue: useCases.revise },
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

  /** Sends a revision quoting version 3. */
  const put = (body: object): request.Test =>
    admin(server().put('/content/admin/site-settings').set('if-match', '"3"')).send(body);

  it('answers 401 before reading the body of an anonymous call', async (): Promise<void> => {
    for (const call of [
      (): request.Test => server().get('/content/admin/site-settings'),
      (): request.Test => server().put('/content/admin/site-settings').send({ sections: 1 }),
    ]) {
      const response: request.Response = await call();
      expect(response.status).toBe(401);
      expect(response.body.code).toBe('auth.unauthorized');
    }
    expect(useCases.revise.execute).not.toHaveBeenCalled();
  });

  it('reads the settings with their version as ETag, matching the fixture', async (): Promise<void> => {
    useCases.get.execute.mockResolvedValue(view(FIXTURE.version));
    const response: request.Response = await admin(server().get('/content/admin/site-settings'));
    expect(response.status).toBe(200);
    expect(response.headers['etag']).toBe(`"${FIXTURE.version}"`);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(AdminSiteSettingsDtoSchema.parse(response.body)).toEqual(FIXTURE);
  });

  it('revises with If-Match, trims the texts and answers the new ETag', async (): Promise<void> => {
    useCases.revise.execute.mockResolvedValue({ ...view(4), revision: 9 });
    const response: request.Response = await put({
      ...BODY,
      copy: { 'hero.hello': { fr: ' Bonjour ', en: ' Hello ' } },
    });
    expect(response.status).toBe(200);
    expect(response.headers['etag']).toBe('"4"');
    expect(response.body).not.toHaveProperty('revision');
    expect(useCases.revise.execute).toHaveBeenCalledWith(3, {
      ...BODY,
      copy: { 'hero.hello': { fr: 'Bonjour', en: 'Hello' } },
    });
  });

  it('refuses a body without the CV (400) and reports one that is no document (422)', async (): Promise<void> => {
    const missing: request.Response = await put({ ...BODY, cv: undefined });
    expect(missing.status).toBe(400);
    expect(missing.body.errors[0].field).toBe('cv');
    expect(useCases.revise.execute).not.toHaveBeenCalled();
    useCases.revise.execute.mockRejectedValue(new CvNotDocumentError(['cv.fr']));
    const image: request.Response = await put(BODY);
    expect(image.status).toBe(422);
    expect(image.body).toMatchObject({ code: 'content.cv-not-document', details: ['cv.fr'] });
  });

  it('requires If-Match (428) and reports a stale version (412)', async (): Promise<void> => {
    const missing: request.Response = await admin(
      server().put('/content/admin/site-settings'),
    ).send(BODY);
    expect(missing.status).toBe(428);
    expect(missing.body.code).toBe('request.precondition-required');
    useCases.revise.execute.mockRejectedValue(new VersionMismatchError('stale'));
    const stale: request.Response = await put(BODY);
    expect(stale.status).toBe(412);
    expect(stale.body.code).toBe('content.version-mismatch');
  });

  it('rejects an unknown text and a missing section (400)', async (): Promise<void> => {
    for (const body of [
      { ...BODY, copy: { 'hero.gone': { fr: 'a', en: 'b' } } },
      { ...BODY, sections: BODY.sections.slice(1) },
    ]) {
      const invalid: request.Response = await put(body);
      expect(invalid.status).toBe(400);
      expect(invalid.body.code).toBe('request.invalid');
    }
    expect(useCases.revise.execute).not.toHaveBeenCalled();
  });

  it('reports the rules of the page and the social image (422)', async (): Promise<void> => {
    useCases.revise.execute.mockRejectedValueOnce(
      new InvalidValueError('sections.5.visible', 'the contact section stays visible'),
    );
    const domain: request.Response = await put(BODY);
    expect(domain.status).toBe(422);
    expect(domain.body.errors).toEqual([
      {
        field: 'sections.5.visible',
        message: 'sections.5.visible: the contact section stays visible',
      },
    ]);
    useCases.revise.execute.mockRejectedValueOnce(new MediaNotFoundError(['gone']));
    expect((await put(BODY)).body).toMatchObject({ status: 422, code: 'content.media-not-found' });
    useCases.revise.execute.mockRejectedValueOnce(new CoverNotImageError(['socialImage']));
    expect((await put(BODY)).body).toMatchObject({ status: 422, code: 'content.cover-not-image' });
  });
});

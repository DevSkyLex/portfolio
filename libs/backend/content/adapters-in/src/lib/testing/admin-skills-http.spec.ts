import type { INestApplication } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test, type TestingModule } from '@nestjs/testing';
import { readFileSync } from 'node:fs';
import type { Server } from 'node:http';
import { AdminAuthModule } from '@vfortin/backend-auth';
import { PROBLEM_MAPPER, ProblemDetailsFilter } from '@vfortin/backend-http';
import {
  GetAdminSkills,
  ReviseSkills,
  type SkillGroupList,
  VersionMismatchError,
} from '@vfortin/content-application';
import { type AdminSkillsDto, AdminSkillsDtoSchema } from '@vfortin/content-contracts';
import { InvalidValueError, LocalizedText, type SkillGroup } from '@vfortin/content-domain';
import { type JWK, SignJWT, exportJWK, generateKeyPair } from 'jose';
import request from 'supertest';
import { AdminSkillsController } from '@internal/content-adapters-in/lib/http/controllers/admin-skills/admin-skills.controller';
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
const FIXTURE: AdminSkillsDto = JSON.parse(
  readFileSync(
    new URL(
      '../../../../../../contracts/content/src/lib/testing/admin-skills.fixture.json',
      import.meta.url,
    ),
    'utf8',
  ),
) as AdminSkillsDto;

/**
 * Function list
 *
 * @description
 * Groups of the fixture at the supplied list version.
 *
 * @param {number} version - List version.
 * @returns {SkillGroupList} Groups and version.
 */
function list(version: number): SkillGroupList {
  return {
    groups: FIXTURE.groups.map(
      (group: AdminSkillsDto['groups'][number], position: number): SkillGroup => ({
        id: group.id,
        domain: LocalizedText.of('domain', group.domain),
        usage: LocalizedText.of('usage', group.usage),
        techs: group.techs.map((key: string) => ({ key, language: null })),
        position,
      }),
    ),
    version,
  };
}

describe('AdminSkillsController', (): void => {
  let app: INestApplication<Server>;
  let token: string;
  const useCases = {
    get: { execute: vi.fn<GetAdminSkills['execute']>() },
    revise: { execute: vi.fn<ReviseSkills['execute']>() },
  } satisfies {
    get: Pick<GetAdminSkills, 'execute'>;
    revise: Pick<ReviseSkills, 'execute'>;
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
      controllers: [AdminSkillsController],
      providers: [
        { provide: GetAdminSkills, useValue: useCases.get },
        { provide: ReviseSkills, useValue: useCases.revise },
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
  const put = (groups: unknown): request.Test =>
    admin(server().put('/content/admin/skills').set('if-match', '"3"')).send({ groups });

  it('answers 401 before reading the body of an anonymous call', async (): Promise<void> => {
    expect((await server().get('/content/admin/skills')).status).toBe(401);
    expect((await server().put('/content/admin/skills').send({ groups: 1 })).status).toBe(401);
    expect(useCases.revise.execute).not.toHaveBeenCalled();
  });

  it('reads the groups with the list version as ETag, matching the fixture', async (): Promise<void> => {
    useCases.get.execute.mockResolvedValue(list(FIXTURE.version));
    const response: request.Response = await admin(server().get('/content/admin/skills'));
    expect(response.status).toBe(200);
    expect(response.headers['etag']).toBe(`"${FIXTURE.version}"`);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(AdminSkillsDtoSchema.parse(response.body)).toEqual(FIXTURE);
  });

  it('replaces the list with If-Match and answers the new ETag', async (): Promise<void> => {
    useCases.revise.execute.mockResolvedValue({ ...list(4), revision: 9 });
    const added: object = {
      domain: { fr: 'Données', en: 'Data' },
      usage: { fr: 'Petites API.', en: 'Small APIs.' },
      techs: ['nodejs'],
    };
    const response: request.Response = await put([...FIXTURE.groups, added]);
    expect(response.status).toBe(200);
    expect(response.headers['etag']).toBe('"4"');
    expect(response.body).toEqual({ ...FIXTURE, version: 4 });
    expect(useCases.revise.execute).toHaveBeenCalledWith(3, [...FIXTURE.groups, added]);
  });

  it('shows the French text of a group stored without English', async (): Promise<void> => {
    const [first] = list(1).groups;
    if (first === undefined) throw new Error('Missing fixture');
    useCases.get.execute.mockResolvedValue({
      groups: [{ ...first, domain: LocalizedText.of('domain', { fr: 'Outils' }) }],
      version: 1,
    });
    const response: request.Response = await admin(server().get('/content/admin/skills'));
    expect(response.body.groups[0].domain).toEqual({ fr: 'Outils', en: 'Outils' });
  });

  it('requires If-Match (428) and reports a stale version (412)', async (): Promise<void> => {
    const missing: request.Response = await admin(server().put('/content/admin/skills')).send({
      groups: [],
    });
    expect(missing.status).toBe(428);
    useCases.revise.execute.mockRejectedValue(new VersionMismatchError('stale'));
    const stale: request.Response = await put([]);
    expect(stale.status).toBe(412);
    expect(stale.body.code).toBe('content.version-mismatch');
  });

  it('rejects an invalid body (400) and an invalid value (422 on its field)', async (): Promise<void> => {
    const invalid: request.Response = await put([{ ...FIXTURE.groups[0], techs: [] }]);
    expect(invalid.status).toBe(400);
    expect(invalid.body.code).toBe('request.invalid');
    expect(useCases.revise.execute).not.toHaveBeenCalled();
    useCases.revise.execute.mockRejectedValue(
      new InvalidValueError('groups.0.techs', 'a tech appears twice'),
    );
    const domain: request.Response = await put([]);
    expect(domain.status).toBe(422);
    expect(domain.body.errors).toEqual([
      { field: 'groups.0.techs', message: 'groups.0.techs: a tech appears twice' },
    ]);
  });
});

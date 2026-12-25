import type { INestApplication } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test, type TestingModule } from '@nestjs/testing';
import type { Server } from 'node:http';
import { AdminAuthModule } from '@vfortin/backend-auth';
import { PROBLEM_MAPPER, ProblemDetailsFilter } from '@vfortin/backend-http';
import { ArchitecturePreviewDtoSchema } from '@vfortin/content-contracts';
import { type JWK, SignJWT, exportJWK, generateKeyPair } from 'jose';
import request from 'supertest';
import { AdminDiagramController } from '@internal/content-adapters-in/lib/http/controllers/admin-diagram/admin-diagram.controller';
import { contentProblemMapper } from '@internal/content-adapters-in/lib/http/mappers/content-problem/content-problem.mapper';

/**
 * Constant ISSUER
 *
 * @description
 * Issuer of the test access token.
 */
const ISSUER: string = 'https://exemple.fr/api/auth';

/** Path of the preview. */
const PATH: string = '/content/admin/diagrams/architecture';

describe('AdminDiagramController', (): void => {
  let app: INestApplication<Server>;
  let token: string;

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
      controllers: [AdminDiagramController],
      providers: [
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

  const preview = (body: object): request.Test =>
    request(app.getHttpServer()).post(PATH).set('authorization', `Bearer ${token}`).send(body);

  it('answers 401 before reading the body of an anonymous call', async (): Promise<void> => {
    const response: request.Response = await request(app.getHttpServer()).post(PATH).send({});
    expect(response.status).toBe(401);
    expect(response.body.code).toBe('auth.unauthorized');
  });

  it('answers the drawing of the source, never stored', async (): Promise<void> => {
    const source: string = 'description: Deux services.\na: A\nb: B\na -> b: HTTPS\n';
    const response: request.Response = await preview({ source });
    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(ArchitecturePreviewDtoSchema.parse(response.body)).toEqual(response.body);
    expect(response.body).toMatchObject({
      ok: true,
      diagram: { type: 'architecture', source, description: 'Deux services.' },
    });
  });

  it('answers 200 with the errors of a broken source', async (): Promise<void> => {
    const response: request.Response = await preview({ source: '\na: A\na -> b' });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      ok: false,
      errors: [{ line: 3, code: 'unknown-name', name: 'b' }],
    });
  });

  it('refuses a missing or oversized source (400)', async (): Promise<void> => {
    for (const body of [{}, { source: 'x'.repeat(10_001) }]) {
      const response: request.Response = await preview(body);
      expect(response.status).toBe(400);
      expect(response.body.code).toBe('request.invalid');
    }
  });
});

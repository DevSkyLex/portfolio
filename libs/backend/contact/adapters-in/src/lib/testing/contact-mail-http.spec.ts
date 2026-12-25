import type { Server as NodeHttpServer } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import type { TestingModule } from '@nestjs/testing';
import type { Mock } from 'vitest';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { AdminAuthModule } from '@vfortin/backend-auth';
import { PROBLEM_MAPPER, ProblemDetailsFilter } from '@vfortin/backend-http';
import {
  CreateMailTemplate,
  DeleteMailTemplate,
  GetMailSettings,
  ListContactReplies,
  ListMailTemplates,
  MailDeliveryError,
  PreviewMail,
  ReplyToContactMessage,
  RetryContactReply,
  ReviseMailTemplate,
  SendTestMail,
  VersionMismatchError,
  type StoredReply,
} from '@vfortin/contact-application';
import {
  ContactReplyAcceptedSchema,
  ContactReplyDtoSchema,
  ContactReplyListSchema,
  MailSettingsDtoSchema,
  MailTemplateDtoSchema,
  MailTemplateListSchema,
} from '@vfortin/contact-contracts';
import {
  ContactMessage,
  ContactReply,
  DomainError,
  InvalidMailError,
  MailTemplate,
  NotificationJob,
  type NotificationJobProps,
} from '@vfortin/contact-domain';
import { type JWK, SignJWT, exportJWK, generateKeyPair } from 'jose';
import { readFileSync } from 'node:fs';
import request from 'supertest';
import { AdminContactReplyController } from '@internal/contact-adapters-in/lib/http/controllers/admin-contact-reply/admin-contact-reply.controller';
import { AdminMailController } from '@internal/contact-adapters-in/lib/http/controllers/admin-mail/admin-mail.controller';
import { contactProblemMapper } from '@internal/contact-adapters-in/lib/http/mappers/contact-problem/contact-problem.mapper';

/**
 * Constant ISSUER
 * @readonly
 *
 * @description
 * Issuer of the test tokens.
 *
 * @type {string}
 */
const ISSUER: string = 'https://exemple.fr/api/auth';

/**
 * Function fixture
 *
 * @description
 * Reads a fixture of the shared contracts.
 * @template T - Shape used by the tests.
 * @param {string} name - File name.
 * @returns {T} Parsed fixture.
 */
function fixture<T>(name: string): T {
  return JSON.parse(
    readFileSync(
      new URL(`../../../../../../contracts/contact/src/lib/testing/${name}`, import.meta.url),
      'utf8',
    ),
  ) as T;
}

/**
 * Constant REPLIES
 * @readonly
 *
 * @description
 * Replies expected by the inbox screen.
 *
 * @type {ReturnType<typeof ContactReplyListSchema.parse>}
 */
const REPLIES: ReturnType<typeof ContactReplyListSchema.parse> = fixture<
  ReturnType<typeof ContactReplyListSchema.parse>
>('contact-reply-list.fixture.json');

/**
 * Constant TEMPLATES
 * @readonly
 *
 * @description
 * Templates expected by the administration.
 *
 * @type {ReturnType<typeof MailTemplateListSchema.parse>}
 */
const TEMPLATES: ReturnType<typeof MailTemplateListSchema.parse> = fixture<
  ReturnType<typeof MailTemplateListSchema.parse>
>('mail-template-list.fixture.json');

/**
 * Function storedReply
 *
 * @description
 * Builds the stored reply whose serialization is one of the fixture.
 * @param {number} index - Position in the fixture.
 * @param {Partial<NotificationJobProps>} state - State of its job.
 * @returns {StoredReply} Reply and job.
 */
function storedReply(index: number, state: Partial<NotificationJobProps>): StoredReply {
  const dto: (typeof REPLIES)['member'][number] | undefined = REPLIES.member[index];
  if (!dto) throw new Error('fixture missing');
  const createdAt: Date = new Date(dto.createdAt);
  return {
    reply: ContactReply.rehydrate({
      id: dto.id,
      messageId: 'm1',
      subject: dto.subject,
      body: dto.body,
      createdAt,
    }),
    job: NotificationJob.rehydrate({
      id: `job-${index}`,
      messageId: 'm1',
      kind: 'reply',
      replyId: dto.id,
      mail: null,
      status: 'pending',
      attempts: 0,
      nextAttemptAt: createdAt,
      lastError: null,
      sentAt: null,
      providerId: 'provider',
      ...state,
    }),
  };
}

describe('AdminContactReplyController and AdminMailController', (): void => {
  let app: INestApplication<NodeHttpServer>;
  let token: string;
  const useCases: {
    list: { execute: Mock<ListContactReplies['execute']> };
    reply: { execute: Mock<ReplyToContactMessage['execute']> };
    retry: { execute: Mock<RetryContactReply['execute']> };
    settings: { execute: Mock<GetMailSettings['execute']> };
    templates: { execute: Mock<ListMailTemplates['execute']> };
    create: { execute: Mock<CreateMailTemplate['execute']> };
    revise: { execute: Mock<ReviseMailTemplate['execute']> };
    remove: { execute: Mock<DeleteMailTemplate['execute']> };
    preview: { execute: Mock<PreviewMail['execute']> };
    test: { execute: Mock<SendTestMail['execute']> };
  } = {
    list: { execute: vi.fn<ListContactReplies['execute']>() },
    reply: { execute: vi.fn<ReplyToContactMessage['execute']>() },
    retry: { execute: vi.fn<RetryContactReply['execute']>() },
    settings: { execute: vi.fn<GetMailSettings['execute']>() },
    templates: { execute: vi.fn<ListMailTemplates['execute']>() },
    create: { execute: vi.fn<CreateMailTemplate['execute']>() },
    revise: { execute: vi.fn<ReviseMailTemplate['execute']>() },
    remove: { execute: vi.fn<DeleteMailTemplate['execute']>() },
    preview: { execute: vi.fn<PreviewMail['execute']>() },
    test: { execute: vi.fn<SendTestMail['execute']>() },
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
      controllers: [AdminContactReplyController, AdminMailController],
      providers: [
        { provide: ListContactReplies, useValue: useCases.list },
        { provide: ReplyToContactMessage, useValue: useCases.reply },
        { provide: RetryContactReply, useValue: useCases.retry },
        { provide: GetMailSettings, useValue: useCases.settings },
        { provide: ListMailTemplates, useValue: useCases.templates },
        { provide: CreateMailTemplate, useValue: useCases.create },
        { provide: ReviseMailTemplate, useValue: useCases.revise },
        { provide: DeleteMailTemplate, useValue: useCases.remove },
        { provide: PreviewMail, useValue: useCases.preview },
        { provide: SendTestMail, useValue: useCases.test },
        { provide: PROBLEM_MAPPER, useValue: contactProblemMapper },
        { provide: APP_FILTER, useClass: ProblemDetailsFilter },
      ],
    }).compile();
    app = moduleRef.createNestApplication<INestApplication<NodeHttpServer>>();
    await app.init();
  });

  afterAll(async (): Promise<void> => {
    await app.close();
  });

  beforeEach((): void => {
    vi.resetAllMocks();
  });

  const server = (): ReturnType<typeof request> => request(app.getHttpServer());
  const admin: (call: request.Test) => request.Test = (call: request.Test): request.Test =>
    call.set('authorization', `Bearer ${token}`);
  const [, template] = TEMPLATES.member;
  const text: Record<string, unknown> = {
    name: template?.name,
    enabled: template?.enabled,
    subject: template?.subject,
    body: template?.body,
  };
  const saved: MailTemplate = MailTemplate.rehydrate({
    id: template?.id ?? '',
    kind: 'reply',
    name: template?.name ?? '',
    enabled: true,
    subject: template?.subject ?? { fr: '', en: '' },
    body: template?.body ?? { fr: '', en: '' },
    position: 5,
    updatedAt: new Date(template?.updatedAt ?? 0),
    version: 2,
  });

  it.each([
    ['get', '/contact/admin/messages/m1/replies'],
    ['post', '/contact/admin/messages/m1/replies'],
    ['post', '/contact/admin/messages/m1/replies/r1/retry'],
    ['get', '/contact/admin/mail/settings'],
    ['get', '/contact/admin/mail/templates'],
    ['post', '/contact/admin/mail/templates'],
    ['put', '/contact/admin/mail/templates/t1'],
    ['delete', '/contact/admin/mail/templates/t1'],
    ['post', '/contact/admin/mail/preview'],
    ['post', '/contact/admin/mail/test'],
  ] as const)('refuses %s %s without an administrator token', async (method, path) => {
    expect((await server()[method](path)).status).toBe(401);
  });

  describe('replies', (): void => {
    it('lists them in the shared contract format', async (): Promise<void> => {
      useCases.list.execute.mockResolvedValue({
        replies: [
          storedReply(0, { status: 'sent', sentAt: new Date('2026-11-03T10:00:15.000Z') }),
          storedReply(1, {
            status: 'failed',
            lastError: 'uncertain:invalid_idempotent_request',
          }),
        ],
        variables: REPLIES.variables,
      });
      const response: request.Response = await admin(
        server().get('/contact/admin/messages/m1/replies'),
      );
      expect(response.status).toBe(200);
      expect(response.headers['cache-control']).toBe('no-store');
      expect(ContactReplyListSchema.parse(response.body)).toEqual(REPLIES);
      expect(JSON.stringify(response.body)).not.toMatch(/invalid_idempotent|provider/);
    });

    it('queues one with If-Match and returns the answered message', async (): Promise<void> => {
      const message: ContactMessage = ContactMessage.receive({
        id: 'm1',
        name: 'Camille Martin',
        email: 'camille@exemple.fr',
        subject: 'job',
        body: 'Bonjour, nous recrutons un développeur Angular à Tours.',
        locale: 'fr',
        receivedAt: new Date('2026-11-02T10:00:00Z'),
      }).answer(new Date('2026-11-03T10:00:00Z'));
      useCases.reply.execute.mockResolvedValue({ stored: storedReply(0, {}), message, version: 2 });
      const response: request.Response = await admin(
        server()
          .post('/contact/admin/messages/m1/replies')
          .set('if-match', '"1"')
          .send({ subject: ' Re ', body: 'Bonjour', to: 'autre@exemple.fr' }),
      );
      expect(response.status).toBe(201);
      expect(response.headers['etag']).toBe('"2"');
      expect(ContactReplyAcceptedSchema.parse(response.body)).toMatchObject({
        reply: { status: 'queued', sentAt: null, failure: null },
        message: { status: 'read', answeredAt: '2026-11-03T10:00:00.000Z', version: 2 },
      });
      expect(useCases.reply.execute).toHaveBeenCalledWith({
        messageId: 'm1',
        expectedVersion: 1,
        subject: 'Re',
        body: 'Bonjour',
      });
    });

    it('requires the version of the message (428) and a valid text (400)', async (): Promise<void> => {
      const path: string = '/contact/admin/messages/m1/replies';
      expect(
        (await admin(server().post(path).send({ subject: 'Re', body: 'Bonjour' }))).status,
      ).toBe(428);
      const invalid: request.Response = await admin(
        server().post(path).set('if-match', '"1"').send({ subject: '', body: 'Bonjour' }),
      );
      expect(invalid.status).toBe(400);
      expect(invalid.body.errors[0].field).toBe('subject');
    });

    it.each([
      [new VersionMismatchError(), 412],
      [new InvalidMailError('body', 'too long'), 422],
    ])('maps %s', async (error, status): Promise<void> => {
      useCases.reply.execute.mockRejectedValue(error);
      const response: request.Response = await admin(
        server()
          .post('/contact/admin/messages/m1/replies')
          .set('if-match', '"1"')
          .send({ subject: 'Re', body: 'Bonjour' }),
      );
      expect(response.status).toBe(status);
      expect(response.body.code).toBe(error.code);
    });

    it('sends a failed one again, and refuses any other (409)', async (): Promise<void> => {
      useCases.retry.execute.mockResolvedValueOnce(storedReply(1, {}));
      const path: string = '/contact/admin/messages/m1/replies/r1/retry';
      const response: request.Response = await admin(server().post(path));
      expect(response.status).toBe(200);
      expect(ContactReplyDtoSchema.parse(response.body).status).toBe('queued');
      expect(useCases.retry.execute).toHaveBeenCalledWith('m1', 'r1');
      useCases.retry.execute.mockRejectedValueOnce(new DomainError('contact.not-failed', 'no'));
      expect((await admin(server().post(path))).status).toBe(409);
    });
  });

  describe('mail', (): void => {
    it('shows the settings without anything else', async (): Promise<void> => {
      useCases.settings.execute.mockResolvedValue({
        transport: 'resend',
        from: 'Portfolio <noreply@exemple.fr>',
        replyTo: 'contact@exemple.fr',
        notifyTo: 'contact@exemple.fr',
        siteUrl: 'https://exemple.fr',
        acknowledgement: false,
      });
      const response: request.Response = await admin(server().get('/contact/admin/mail/settings'));
      expect(response.body).toEqual(MailSettingsDtoSchema.parse(response.body));
      expect(response.body).toMatchObject({ transport: 'resend', acknowledgement: false });
    });

    it('lists the templates in the shared contract format', async (): Promise<void> => {
      const [notification] = TEMPLATES.member;
      if (!notification) throw new Error('fixture missing');
      useCases.templates.execute.mockResolvedValue([
        MailTemplate.rehydrate({
          id: notification.id,
          kind: 'notification',
          name: notification.name,
          enabled: true,
          subject: notification.subject,
          body: notification.body,
          position: 0,
          updatedAt: null,
          version: 0,
        }),
        saved,
      ]);
      const response: request.Response = await admin(server().get('/contact/admin/mail/templates'));
      expect(MailTemplateListSchema.parse(response.body)).toEqual(TEMPLATES);
    });

    it('creates and changes a template, returning its version', async (): Promise<void> => {
      useCases.create.execute.mockResolvedValue({ template: saved, version: 1 });
      const created: request.Response = await admin(
        server().post('/contact/admin/mail/templates').send(text),
      );
      expect(created.status).toBe(201);
      expect(created.headers['etag']).toBe('"1"');
      expect(MailTemplateDtoSchema.parse(created.body).version).toBe(1);
      useCases.revise.execute.mockResolvedValue({ template: saved, version: 3 });
      const revised: request.Response = await admin(
        server().put(`/contact/admin/mail/templates/${saved.id}`).set('if-match', '"2"').send(text),
      );
      expect(revised.status).toBe(200);
      expect(revised.headers['etag']).toBe('"3"');
      expect(useCases.revise.execute).toHaveBeenCalledWith(saved.id, 2, text);
    });

    it('names the language of an unknown variable (422)', async (): Promise<void> => {
      useCases.create.execute.mockRejectedValue(
        new InvalidMailError('body.en', 'unknown variable', 'contact.unknown-variable'),
      );
      const response: request.Response = await admin(
        server().post('/contact/admin/mail/templates').send(text),
      );
      expect(response.status).toBe(422);
      expect(response.body).toMatchObject({
        code: 'contact.unknown-variable',
        errors: [{ field: 'body.en' }],
      });
    });

    it('deletes at the version read, 0 included', async (): Promise<void> => {
      const response: request.Response = await admin(
        server().delete('/contact/admin/mail/templates/t1').set('if-match', '"0"'),
      );
      expect(response.status).toBe(204);
      expect(useCases.remove.execute).toHaveBeenCalledWith('t1', 0);
    });

    it('previews a text, and tests it with the reason of a refusal (502)', async (): Promise<void> => {
      const body: Record<string, string> = {
        kind: 'reply',
        locale: 'fr',
        subject: 'Re',
        body: 'Bonjour',
      };
      useCases.preview.execute.mockReturnValue({ subject: 'Re', html: '<p>', text: 'Bonjour' });
      const preview: request.Response = await admin(
        server().post('/contact/admin/mail/preview').send(body),
      );
      expect(preview.status).toBe(200);
      expect(preview.body).toEqual({ subject: 'Re', html: '<p>', text: 'Bonjour' });
      expect((await admin(server().post('/contact/admin/mail/test').send(body))).status).toBe(204);
      expect(useCases.test.execute).toHaveBeenCalledWith(body);
      useCases.test.execute.mockRejectedValue(
        new MailDeliveryError('rejected', 'validation_error', false),
      );
      const refused: request.Response = await admin(
        server().post('/contact/admin/mail/test').send(body),
      );
      expect(refused.status).toBe(502);
      expect(refused.body).toMatchObject({
        code: 'contact.mail-not-sent',
        title: 'The mail was not sent (rejected:validation_error).',
        details: ['rejected'],
      });
    });
  });
});

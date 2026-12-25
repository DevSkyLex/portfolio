import {
  ContactMessage,
  type MailTemplate,
  type MailTemplateText,
  type NotificationJobProps,
} from '@vfortin/contact-domain';
import {
  MailDeliveryError,
  NotFoundError,
  RateLimitedError,
  VersionMismatchError,
} from '@internal/contact-application/lib/errors/application-error';
import {
  ACKNOWLEDGEMENT_TEMPLATE_ID,
  BUILT_IN_TEMPLATES,
  isBuiltInTemplate,
  NOTIFICATION_TEMPLATE_ID,
} from '@internal/contact-application/lib/mail/built-in-templates';
import type { StoredReply } from '@internal/contact-application/lib/ports/contact/contact.ports';
import {
  FakeMailer,
  FakeRateLimiter,
  FixedClock,
  InMemoryContactStore,
  InMemoryMailTemplates,
  SequenceIds,
  TEST_MAIL_SETTINGS,
} from '@internal/contact-application/lib/testing/contact.fakes';
import { CreateMailTemplate } from '@internal/contact-application/lib/use-cases/create-mail-template/create-mail-template.use-case';
import { DeleteMailTemplate } from '@internal/contact-application/lib/use-cases/delete-mail-template/delete-mail-template.use-case';
import { DeliverPendingNotifications } from '@internal/contact-application/lib/use-cases/deliver-pending-notifications/deliver-pending-notifications.use-case';
import { GetMailSettings } from '@internal/contact-application/lib/use-cases/get-mail-settings/get-mail-settings.use-case';
import { ListContactReplies } from '@internal/contact-application/lib/use-cases/list-contact-replies/list-contact-replies.use-case';
import { ListMailTemplates } from '@internal/contact-application/lib/use-cases/list-mail-templates/list-mail-templates.use-case';
import { PreviewMail } from '@internal/contact-application/lib/use-cases/preview-mail/preview-mail.use-case';
import { ReplyToContactMessage } from '@internal/contact-application/lib/use-cases/reply-to-contact-message/reply-to-contact-message.use-case';
import { RetryContactReply } from '@internal/contact-application/lib/use-cases/retry-contact-reply/retry-contact-reply.use-case';
import { ReviseMailTemplate } from '@internal/contact-application/lib/use-cases/revise-mail-template/revise-mail-template.use-case';
import { SendTestMail } from '@internal/contact-application/lib/use-cases/send-test-mail/send-test-mail.use-case';

/**
 * Constant now
 * @readonly
 *
 * @description
 * Fixed instant of the tests.
 *
 * @type {Date}
 */
const now: Date = new Date('2026-11-03T10:00:00Z');

/**
 * Constant text
 * @readonly
 *
 * @description
 * Reply template typed by the owner.
 *
 * @type {MailTemplateText}
 */
const text: MailTemplateText = {
  name: 'Relance',
  enabled: true,
  subject: { fr: 'Re: {{subject}}', en: 'Re: {{subject}}' },
  body: { fr: 'Bonjour {{name}}', en: 'Hello {{name}}' },
};

/**
 * Function setup
 *
 * @description
 * Wires the use cases of the replies over a store that holds the message `m1`.
 * @returns {object} Fakes and use cases.
 */
function setup(): {
  store: InMemoryContactStore;
  limiter: FakeRateLimiter;
  mailer: FakeMailer;
  clock: FixedClock;
  reply: ReplyToContactMessage;
  list: ListContactReplies;
  retry: RetryContactReply;
  deliver: DeliverPendingNotifications;
} {
  const store: InMemoryContactStore = new InMemoryContactStore();
  store.messages.set(
    'm1',
    ContactMessage.receive({
      id: 'm1',
      name: 'Camille Martin',
      email: 'camille@exemple.fr',
      subject: 'project',
      body: 'Bonjour, je cherche un développeur pour une application.',
      locale: 'fr',
      receivedAt: new Date('2026-11-02T10:00:00Z'),
    }),
  );
  const limiter: FakeRateLimiter = new FakeRateLimiter();
  const mailer: FakeMailer = new FakeMailer();
  const clock: FixedClock = new FixedClock(now);
  return {
    store,
    limiter,
    mailer,
    clock,
    reply: new ReplyToContactMessage(store, limiter, clock, new SequenceIds(), TEST_MAIL_SETTINGS),
    list: new ListContactReplies(store.messageRepository, store.replyRepository),
    retry: new RetryContactReply(store.replyRepository, store.jobRepository, clock),
    deliver: new DeliverPendingNotifications(
      store.jobRepository,
      mailer,
      clock,
      TEST_MAIL_SETTINGS,
    ),
  };
}

describe('ReplyToContactMessage', (): void => {
  it('queues the reply for the stored address and marks the message answered', async (): Promise<void> => {
    const { store, reply, deliver, mailer } = setup();
    const purgeAt: Date | undefined = store.messages.get('m1')?.snapshot().purgeAt;
    const result: Awaited<ReturnType<ReplyToContactMessage['execute']>> = await reply.execute({
      messageId: 'm1',
      expectedVersion: 1,
      subject: 'Re: Un projet à construire',
      body: 'Bonjour,\n\nEn Angular, on écrit {{name}}.',
    });
    expect(result.version).toBe(2);
    expect(result.stored.job.status).toBe('pending');
    expect(store.messages.get('m1')?.snapshot()).toMatchObject({
      status: 'read',
      answeredAt: now,
      purgeAt,
    });
    await deliver.execute();
    expect(mailer.sent[0]).toMatchObject({
      key: result.stored.job.id,
      to: { name: 'Camille Martin', email: 'camille@exemple.fr' },
      replyTo: { email: 'reponses@exemple.test' },
      subject: 'Re: Un projet à construire',
      headers: {},
      thread: [],
    });
    expect(mailer.sent[0]?.text).toContain('on écrit {{name}}.');
  });

  it('refers a second reply to the first one', async (): Promise<void> => {
    const { reply } = setup();
    const first: StoredReply = (
      await reply.execute({ messageId: 'm1', expectedVersion: 1, subject: 'Re', body: 'Un' })
    ).stored;
    const second: NotificationJobProps = (
      await reply.execute({ messageId: 'm1', expectedVersion: 2, subject: 'Re', body: 'Deux' })
    ).stored.job.snapshot();
    expect(second.mail?.thread).toEqual([first.job.id]);
  });

  it('writes nothing when the message changed, does not exist or cannot be queued', async (): Promise<void> => {
    const { store, reply } = setup();
    const command: { subject: string; body: string } = { subject: 'Re', body: 'Bonjour' };
    await expect(
      reply.execute({ messageId: 'm1', expectedVersion: 4, ...command }),
    ).rejects.toBeInstanceOf(VersionMismatchError);
    await expect(
      reply.execute({ messageId: 'm2', expectedVersion: 1, ...command }),
    ).rejects.toBeInstanceOf(NotFoundError);
    store.failJobInsert = true;
    await expect(
      reply.execute({ messageId: 'm1', expectedVersion: 1, ...command }),
    ).rejects.toThrow('insert rejected');
    expect(store.replies.size).toBe(0);
    expect(store.messages.get('m1')?.snapshot().answeredAt).toBeNull();
  });

  it('limits the replies to thirty per hour', async (): Promise<void> => {
    const { reply, limiter } = setup();
    limiter.counts.set('contact-reply', 30);
    await expect(
      reply.execute({ messageId: 'm1', expectedVersion: 1, subject: 'Re', body: 'Bonjour' }),
    ).rejects.toBeInstanceOf(RateLimitedError);
  });
});

describe('ListContactReplies', (): void => {
  it('lists the replies with the values of the template variables', async (): Promise<void> => {
    const { reply, list } = setup();
    await reply.execute({ messageId: 'm1', expectedVersion: 1, subject: 'Re', body: 'Bonjour' });
    const { replies, variables } = await list.execute('m1');
    expect(replies.map((stored): string => stored.reply.snapshot().body)).toEqual(['Bonjour']);
    expect(variables).toEqual({
      name: 'Camille Martin',
      company: '',
      subject: 'Un projet à construire',
      date: '2 novembre 2026',
    });
    await expect(list.execute('m2')).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('RetryContactReply', (): void => {
  it('sends a failed reply again under the same key, and only a failed one', async (): Promise<void> => {
    const { store, reply, retry, deliver, mailer } = setup();
    const { reply: sent, job } = (
      await reply.execute({ messageId: 'm1', expectedVersion: 1, subject: 'Re', body: 'Bonjour' })
    ).stored;
    await expect(retry.execute('m1', sent.id)).rejects.toMatchObject({
      code: 'contact.not-failed',
    });
    mailer.failWith = new MailDeliveryError('rejected', 'validation_error', false);
    await deliver.execute();
    mailer.failWith = null;
    expect((await retry.execute('m1', sent.id)).job.snapshot()).toMatchObject({
      status: 'pending',
      attempts: 0,
    });
    await deliver.execute();
    expect(mailer.sent.map((mail): string => mail.key)).toEqual([job.id]);
    expect(store.jobs.get(job.id)?.job.status).toBe('sent');
    await expect(retry.execute('m1', 'other')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('reports a reply that another request queued first', async (): Promise<void> => {
    const { store, reply, deliver, mailer, clock } = setup();
    const { stored } = await reply.execute({
      messageId: 'm1',
      expectedVersion: 1,
      subject: 'Re',
      body: 'Bonjour',
    });
    mailer.failWith = new MailDeliveryError('rejected', 'EENVELOPE', false);
    await deliver.execute();
    const late: RetryContactReply = new RetryContactReply(
      store.replyRepository,
      { ...store.jobRepository, requeue: async (): Promise<boolean> => false },
      clock,
    );
    await expect(late.execute('m1', stored.reply.id)).rejects.toMatchObject({
      code: 'contact.not-failed',
    });
  });
});

describe('mail templates', (): void => {
  it('ships valid texts, with the acknowledgement off', async (): Promise<void> => {
    const templates: MailTemplate[] = await new ListMailTemplates(
      new InMemoryMailTemplates(),
    ).execute();
    expect(templates.map((template): string => template.snapshot().name)).toEqual([
      'Notification',
      'Accusé de réception automatique',
      'Accusé de réception personnel',
      'Proposer un échange',
      'Demander des précisions',
      'Décliner',
    ]);
    for (const template of templates) {
      const props: ReturnType<MailTemplate['snapshot']> = template.snapshot();
      expect(template.revise(props, now).snapshot()).toEqual({ ...props, updatedAt: now });
      expect(props.enabled).toBe(props.kind !== 'acknowledgement');
    }
  });

  it('creates, changes and removes a reply template', async (): Promise<void> => {
    const repository: InMemoryMailTemplates = new InMemoryMailTemplates();
    const clock: FixedClock = new FixedClock(now);
    const created: { template: MailTemplate; version: number } = await new CreateMailTemplate(
      repository,
      clock,
      new SequenceIds(),
    ).execute(text);
    expect(created.version).toBe(1);
    expect(created.template.snapshot()).toMatchObject({ kind: 'reply', position: 5 });
    expect(isBuiltInTemplate(created.template.id)).toBe(false);

    const revise: ReviseMailTemplate = new ReviseMailTemplate(repository, clock);
    const { id } = created.template;
    await expect(revise.execute(id, 1, { ...text, name: 'Relance 2' })).resolves.toMatchObject({
      version: 2,
    });
    await expect(revise.execute(id, 1, text)).rejects.toBeInstanceOf(VersionMismatchError);
    await expect(revise.execute('other', 0, text)).rejects.toBeInstanceOf(NotFoundError);

    const remove: DeleteMailTemplate = new DeleteMailTemplate(repository);
    await expect(remove.execute(id, 1)).rejects.toBeInstanceOf(VersionMismatchError);
    await remove.execute(id, 2);
    await expect(remove.execute(id, 2)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('brings a built-in text back when its change is deleted', async (): Promise<void> => {
    const repository: InMemoryMailTemplates = new InMemoryMailTemplates();
    const shipped: MailTemplate | undefined = BUILT_IN_TEMPLATES.at(-1);
    const id: string = shipped?.id ?? '';
    await new ReviseMailTemplate(repository, new FixedClock(now)).execute(id, 0, text);
    const list: ListMailTemplates = new ListMailTemplates(repository);
    expect((await list.execute()).at(-1)?.snapshot().name).toBe('Relance');
    const remove: DeleteMailTemplate = new DeleteMailTemplate(repository);
    await remove.execute(id, 1);
    expect((await list.execute()).at(-1)).toBe(shipped);
    await expect(remove.execute(id, 0)).resolves.toBeUndefined();
  });

  it('says whether the acknowledgement is sent', async (): Promise<void> => {
    const repository: InMemoryMailTemplates = new InMemoryMailTemplates();
    const settings: GetMailSettings = new GetMailSettings(repository, TEST_MAIL_SETTINGS);
    await expect(settings.execute()).resolves.toEqual({
      ...TEST_MAIL_SETTINGS,
      acknowledgement: false,
    });
    await new ReviseMailTemplate(repository, new FixedClock(now)).execute(
      ACKNOWLEDGEMENT_TEMPLATE_ID,
      0,
      { ...text, body: { fr: 'Bien reçu', en: 'Received' } },
    );
    await expect(settings.execute()).resolves.toMatchObject({ acknowledgement: true });
    expect(isBuiltInTemplate(NOTIFICATION_TEMPLATE_ID)).toBe(true);
  });
});

describe('PreviewMail and SendTestMail', (): void => {
  const preview: PreviewMail = new PreviewMail(TEST_MAIL_SETTINGS);

  it('fills a text with fictional values', (): void => {
    expect(
      preview.execute({
        kind: 'reply',
        locale: 'en',
        subject: 'Re: {{subject}}',
        body: 'Hello {{name}} ({{company}}), {{date}}',
      }),
    ).toMatchObject({
      subject: 'Re: A project to build',
      text: expect.stringContaining('Hello Camille Martin (Atelier Nord), 2 November 2026'),
    });
  });

  it('always previews the notification in French', (): void => {
    expect(
      preview.execute({
        kind: 'notification',
        locale: 'en',
        subject: '{{subject}}',
        body: '{{locale}}',
      }),
    ).toMatchObject({
      subject: 'Un projet à construire',
      text: expect.stringContaining('français'),
      html: expect.stringContaining('lang="fr"'),
    });
  });

  it('refuses an unknown variable', (): void => {
    expect((): unknown =>
      preview.execute({ kind: 'acknowledgement', locale: 'fr', subject: 'x', body: '{{name}}' }),
    ).toThrow(expect.objectContaining({ code: 'contact.unknown-variable' }));
  });

  it('sends a test to the owner only, five times per hour', async (): Promise<void> => {
    const mailer: FakeMailer = new FakeMailer();
    const send: SendTestMail = new SendTestMail(
      preview,
      mailer,
      new FakeRateLimiter(),
      new FixedClock(now),
      new SequenceIds(),
      TEST_MAIL_SETTINGS,
    );
    const request: Parameters<SendTestMail['execute']>[0] = {
      kind: 'acknowledgement',
      locale: 'fr',
      subject: 'Bien reçu',
      body: 'Bonjour',
    };
    mailer.failWith = new MailDeliveryError('rejected', 'restricted_api_key', false);
    await expect(send.execute(request)).rejects.toBe(mailer.failWith);
    mailer.failWith = null;
    for (let i: number = 0; i < 4; i++) await send.execute(request);
    expect(mailer.sent[0]).toMatchObject({
      to: { email: 'contact@exemple.test' },
      subject: '[Test] Bien reçu',
    });
    await expect(send.execute(request)).rejects.toBeInstanceOf(RateLimitedError);
  });
});

import type {
  MailReceipt,
  MailSender,
  OutgoingMail,
} from '@internal/contact-application/lib/ports/contact/contact.ports';
import type { MockInstance } from 'vitest';
import {
  MailDeliveryError,
  NotFoundError,
  RateLimitedError,
  VersionMismatchError,
} from '@internal/contact-application/lib/errors/application-error';
import {
  ACKNOWLEDGEMENT_TEMPLATE_ID,
  BUILT_IN_TEMPLATES,
  NOTIFICATION_TEMPLATE,
} from '@internal/contact-application/lib/mail/built-in-templates';
import { ReviseMailTemplate } from '@internal/contact-application/lib/use-cases/revise-mail-template/revise-mail-template.use-case';
import type { MailContent, MailTemplate, NotificationJobProps } from '@vfortin/contact-domain';
import { NotificationJob } from '@vfortin/contact-domain';
import { ArchiveContactMessage } from '@internal/contact-application/lib/use-cases/archive-contact-message/archive-contact-message.use-case';
import { DeleteContactMessage } from '@internal/contact-application/lib/use-cases/delete-contact-message/delete-contact-message.use-case';
import { ListContactMessages } from '@internal/contact-application/lib/use-cases/list-contact-messages/list-contact-messages.use-case';
import { MarkContactMessageRead } from '@internal/contact-application/lib/use-cases/mark-contact-message-read/mark-contact-message-read.use-case';
import {
  DeliverPendingNotifications,
  DELIVERY_START_WINDOW_MS,
} from '@internal/contact-application/lib/use-cases/deliver-pending-notifications/deliver-pending-notifications.use-case';
import { PurgeExpiredMessages } from '@internal/contact-application/lib/use-cases/purge-expired-messages/purge-expired-messages.use-case';
import {
  SubmitContactMessage,
  type SubmitContactMessageCommand,
} from '@internal/contact-application/lib/use-cases/submit-contact-message/submit-contact-message.use-case';
import {
  type JobEntry,
  FakeMailer,
  FakeRateLimiter,
  FixedClock,
  InMemoryContactStore,
  InMemoryMailTemplates,
  SequenceIds,
  TEST_MAIL_SETTINGS,
} from '@internal/contact-application/lib/testing/contact.fakes';

/**
 * Constant command
 * @readonly
 *
 * @description
 * Valid use-case submission fixture with a fixed origin fingerprint for rate-limit assertions.
 *
 * @type {SubmitContactMessageCommand}
 */
const command: SubmitContactMessageCommand = {
  name: 'Camille Martin',
  company: 'Atelier Nord',
  email: 'camille@exemple.fr',
  subject: 'job',
  body: 'Bonjour, nous recrutons un développeur Angular à Tours.',
  locale: 'fr',
  clientKey: 'fingerprint',
  addressKey: 'address',
};

/**
 * Function setup
 *
 * @description
 * Creates fresh in-memory repositories, fakes and use cases for an isolated application test.
 * @returns {object} Store, limiter, mailer, clock and contact use cases wired to those fakes.
 */
function setup(): {
  store: InMemoryContactStore;
  templates: InMemoryMailTemplates;
  limiter: FakeRateLimiter;
  mailer: FakeMailer;
  clock: FixedClock;
  submit: SubmitContactMessage;
  deliver: DeliverPendingNotifications;
  purge: PurgeExpiredMessages;
} {
  const store: InMemoryContactStore = new InMemoryContactStore();
  const templates: InMemoryMailTemplates = new InMemoryMailTemplates();
  const limiter: FakeRateLimiter = new FakeRateLimiter();
  const mailer: FakeMailer = new FakeMailer();
  const clock: FixedClock = new FixedClock(new Date('2026-11-02T10:00:00Z'));
  return {
    store,
    templates,
    limiter,
    mailer,
    clock,
    submit: new SubmitContactMessage(
      store,
      templates,
      limiter,
      clock,
      new SequenceIds(),
      TEST_MAIL_SETTINGS,
    ),
    deliver: new DeliverPendingNotifications(
      store.jobRepository,
      mailer,
      clock,
      TEST_MAIL_SETTINGS,
    ),
    purge: new PurgeExpiredMessages(store.messageRepository, limiter, clock),
  };
}

describe('SubmitContactMessage', (): void => {
  it('saves the message and its notification together', async (): Promise<void> => {
    const { store, submit } = setup();
    const { id } = await submit.execute(command);
    expect(store.messages.has(id)).toBe(true);
    expect([...store.jobs.values()].map((e): string => e.job.messageId)).toEqual([id]);
  });

  it('saves nothing if the notification cannot be saved', async (): Promise<void> => {
    const { store, submit } = setup();
    store.failJobInsert = true;
    await expect(submit.execute(command)).rejects.toThrow('insert rejected');
    expect(store.messages.size).toBe(0);
  });

  it('limits to five messages per hour and per origin', async (): Promise<void> => {
    const { submit } = setup();
    for (let i: number = 0; i < 5; i++) await submit.execute(command);
    await expect(submit.execute(command)).rejects.toBeInstanceOf(RateLimitedError);
    await expect(submit.execute({ ...command, clientKey: 'other' })).resolves.toBeDefined();
  });
});

describe('DeliverPendingNotifications', (): void => {
  it('sends the notification, with the sender as reply-to', async (): Promise<void> => {
    const { store, submit, deliver, mailer } = setup();
    await submit.execute(command);
    await expect(deliver.execute()).resolves.toEqual({ sent: 1, failed: 0, lost: 0, deferred: 0 });
    expect(mailer.sent[0]).toMatchObject({
      key: 'id-2',
      to: { email: 'contact@exemple.test' },
      replyTo: { name: 'Camille Martin', email: 'camille@exemple.fr' },
      headers: { 'Auto-Submitted': 'auto-generated' },
      subject: '[Portfolio] Une offre de poste — Camille Martin',
    });
    expect(mailer.sent[0]?.text).toContain('Entreprise\u00a0: Atelier Nord');
    expect(mailer.sent[0]?.text).toContain('Reçu le\u00a0: 2 novembre 2026 à 11:00');
    expect([...store.jobs.values()][0]?.job.snapshot()).toMatchObject({
      status: 'sent',
      providerId: 'provider-id-2',
      mail: null,
    });
    await expect(deliver.execute()).resolves.toEqual({ sent: 0, failed: 0, lost: 0, deferred: 0 });
  });

  it('retries later after a failure', async (): Promise<void> => {
    const { store, submit, deliver, mailer, clock } = setup();
    await submit.execute(command);
    mailer.failWith = new MailDeliveryError('unreachable', 'ETIMEDOUT', true);
    await expect(deliver.execute()).resolves.toEqual({ sent: 0, failed: 1, lost: 0, deferred: 0 });
    const entry: JobEntry | undefined = [...store.jobs.values()][0];
    expect(entry?.job.snapshot()).toMatchObject({
      status: 'pending',
      attempts: 1,
      lastError: 'unreachable:ETIMEDOUT',
    });

    mailer.failWith = null;
    await expect(deliver.execute()).resolves.toEqual({ sent: 0, failed: 0, lost: 0, deferred: 0 });
    clock.current = new Date(clock.current.getTime() + 60_000);
    await expect(deliver.execute()).resolves.toEqual({ sent: 1, failed: 0, lost: 0, deferred: 0 });
  });
});

describe('DeliverPendingNotifications (edge cases)', (): void => {
  it('never records the text of an unexpected error, which can quote an address', async (): Promise<void> => {
    const { store, submit, deliver, mailer } = setup();
    await submit.execute(command);
    mailer.failWith = new Error('550 <camille@exemple.fr> unknown');
    await expect(deliver.execute()).resolves.toEqual({ sent: 0, failed: 1, lost: 0, deferred: 0 });
    expect([...store.jobs.values()][0]?.job.snapshot().lastError).toBe('unreachable:unexpected');
  });

  it('does not overwrite a notification taken over by another worker', async (): Promise<void> => {
    const { store, submit, clock } = setup();
    await submit.execute(command);

    // The send outlasts the lease: another worker claims the notification meanwhile.
    const slowMailer: MailSender = {
      send: async (): Promise<MailReceipt> => {
        await store.jobRepository.claimDue(
          new Date('2026-11-02T11:00:00Z'),
          10,
          new Date('2026-11-02T11:05:00Z'),
        );
        return { providerId: null };
      },
    };
    const deliver: DeliverPendingNotifications = new DeliverPendingNotifications(
      store.jobRepository,
      slowMailer,
      clock,
      TEST_MAIL_SETTINGS,
    );
    await expect(deliver.execute()).resolves.toEqual({ sent: 1, failed: 0, lost: 1, deferred: 0 });
    expect([...store.jobs.values()][0]?.job.status).toBe('pending');
  });

  it('formats the notification without a company', async (): Promise<void> => {
    const { submit, deliver, mailer } = setup();
    await submit.execute({ ...command, company: null, subject: 'other' });
    await deliver.execute();
    expect(mailer.sent[0]?.text).toContain('Adresse\u00a0: camille@exemple.fr');
    expect(mailer.sent[0]?.text).not.toContain('Entreprise');
    expect(mailer.sent[0]?.subject).toBe('[Portfolio] Autre chose — Camille Martin');
  });

  it('never sends an empty subject, which a transport refuses', async (): Promise<void> => {
    const { templates, clock, submit, deliver, mailer } = setup();
    await new ReviseMailTemplate(templates, clock).execute(NOTIFICATION_TEMPLATE.id, 0, {
      ...NOTIFICATION_TEMPLATE.snapshot(),
      subject: { fr: '{{company}}', en: null },
    });
    await submit.execute({ ...command, company: null });
    await deliver.execute();
    expect(mailer.sent[0]?.subject).toBe('Une offre de poste');
  });
});

describe('DeliverPendingNotifications (transport answers)', (): void => {
  it('stops at once when the transport refuses the mail', async (): Promise<void> => {
    const { store, submit, deliver, mailer } = setup();
    await submit.execute(command);
    mailer.failWith = new MailDeliveryError('rejected', 'validation_error', false);
    await deliver.execute();
    expect([...store.jobs.values()][0]?.job.snapshot()).toMatchObject({
      status: 'failed',
      attempts: 1,
      lastError: 'rejected:validation_error',
    });
  });

  it('waits for the daily quota without using an attempt', async (): Promise<void> => {
    const { store, submit, deliver, mailer } = setup();
    await submit.execute(command);
    const midnight: Date = new Date('2026-11-03T00:00:00Z');
    mailer.failWith = new MailDeliveryError('quota', 'daily_quota_exceeded', true, midnight);
    await deliver.execute();
    expect([...store.jobs.values()][0]?.job.snapshot()).toMatchObject({
      status: 'pending',
      attempts: 0,
      nextAttemptAt: midnight,
    });
  });

  it('starts no send once the lease of the batch is about to end', async (): Promise<void> => {
    const { store, submit, clock } = setup();
    await submit.execute(command);
    await submit.execute(command);
    const sent: string[] = [];
    const deliver: DeliverPendingNotifications = new DeliverPendingNotifications(
      store.jobRepository,
      {
        send: async (mail: OutgoingMail): Promise<MailReceipt> => {
          sent.push(mail.key);
          clock.current = new Date(clock.current.getTime() + DELIVERY_START_WINDOW_MS);
          return { providerId: null };
        },
      },
      clock,
      TEST_MAIL_SETTINGS,
    );
    await expect(deliver.execute()).resolves.toEqual({ sent: 1, failed: 0, lost: 0, deferred: 1 });
    await expect(deliver.execute()).resolves.toEqual({ sent: 1, failed: 0, lost: 0, deferred: 0 });
    expect(new Set(sent).size).toBe(2);
  });

  it('renders a notification queued before mails were stored', async (): Promise<void> => {
    const { store, submit, deliver, mailer } = setup();
    await submit.execute(command);
    const [entry] = store.jobs.values();
    const mail: MailContent | null | undefined = entry?.job.snapshot().mail;
    const props: NotificationJobProps | undefined = entry?.job.snapshot();
    if (entry && props) entry.job = NotificationJob.rehydrate({ ...props, mail: null });
    await deliver.execute();
    expect(mailer.sent[0]).toEqual({ key: 'id-2', ...mail });
  });

  it('never sends a reply without its mail as a notification', async (): Promise<void> => {
    const { store, submit, deliver, mailer } = setup();
    await submit.execute(command);
    const [entry] = store.jobs.values();
    const props: NotificationJobProps | undefined = entry?.job.snapshot();
    if (entry && props) {
      entry.job = NotificationJob.rehydrate({ ...props, kind: 'reply', mail: null });
    }
    await deliver.execute();
    expect(mailer.sent).toEqual([]);
    expect([...store.jobs.values()][0]?.job.failure).toBe('rejected');
  });
});

describe('acknowledgement', (): void => {
  /**
   * Function enable
   *
   * @description
   * Turns the acknowledgement on with its shipped text.
   * @param {InMemoryMailTemplates} templates - Repository of the test.
   * @param {FixedClock} clock - Clock of the test.
   * @returns {Promise<void>} Completion once saved.
   */
  async function enable(templates: InMemoryMailTemplates, clock: FixedClock): Promise<void> {
    const shipped: MailTemplate | undefined = BUILT_IN_TEMPLATES.find(
      ({ id }): boolean => id === ACKNOWLEDGEMENT_TEMPLATE_ID,
    );
    if (!shipped) throw new Error('missing template');
    await new ReviseMailTemplate(templates, clock).execute(shipped.id, 0, {
      ...shipped.snapshot(),
      enabled: true,
    });
  }

  it('is off until the owner enables it', async (): Promise<void> => {
    const { store, submit } = setup();
    await submit.execute(command);
    expect(store.jobs.size).toBe(1);
  });

  it('answers in the language of the message without repeating what was typed', async (): Promise<void> => {
    const { templates, clock, submit, deliver, mailer } = setup();
    await enable(templates, clock);
    await submit.execute({ ...command, locale: 'en' });
    await deliver.execute();
    const [, mail] = mailer.sent;
    expect(mail).toMatchObject({
      to: { name: '', email: 'camille@exemple.fr' },
      replyTo: { email: 'reponses@exemple.test' },
      subject: 'Your message has arrived',
      headers: { 'Auto-Submitted': 'auto-replied' },
    });
    expect(mail?.text).toContain('sent from exemple.test');
    expect(mail?.text).toContain('You receive this e-mail because');
    expect(JSON.stringify([mail?.subject, mail?.text, mail?.html])).not.toMatch(
      /Camille|Atelier|recrutons/,
    );
  });

  it('is sent once a day to an address, and twenty times a day in all', async (): Promise<void> => {
    const { templates, clock, submit, store } = setup();
    await enable(templates, clock);
    const count: () => number = (): number =>
      [...store.jobs.values()].filter(({ job }): boolean => job.snapshot().kind !== 'notification')
        .length;
    await submit.execute(command);
    await submit.execute(command);
    expect(count()).toBe(1);
    for (let i: number = 0; i < 25; i++) {
      await submit.execute({ ...command, clientKey: `c${i}`, addressKey: `a${i}` });
    }
    expect(count()).toBe(20);
  });
});

describe('PurgeExpiredMessages', (): void => {
  it('deletes messages after three years', async (): Promise<void> => {
    const { store, submit, purge, clock, limiter } = setup();
    await submit.execute(command);
    await expect(purge.execute()).resolves.toEqual({ deleted: 0 });
    clock.current = new Date('2029-11-02T10:00:00Z');
    await expect(purge.execute()).resolves.toEqual({ deleted: 1 });
    expect(store.messages.size).toBe(0);
    expect(limiter.purged).toBe(true);
  });
});

describe('inbox', (): void => {
  it('lists, marks as read, archives with optimistic locking, then deletes', async (): Promise<void> => {
    const { store, submit } = setup();
    const { id } = await submit.execute(command);
    const list: ListContactMessages = new ListContactMessages(store.messageRepository);
    await expect(
      list.execute({ status: 'received', page: 1, pageSize: 500 }),
    ).resolves.toMatchObject({
      total: 1,
    });

    const read: Awaited<ReturnType<MarkContactMessageRead['execute']>> =
      await new MarkContactMessageRead(store.messageRepository).execute(id, 1);
    expect(read).toMatchObject({ version: 2 });
    expect(read.message.status).toBe('read');
    await expect(
      new ArchiveContactMessage(store.messageRepository).execute(id, 1),
    ).rejects.toBeInstanceOf(VersionMismatchError);

    const remove: DeleteContactMessage = new DeleteContactMessage(store.messageRepository);
    await remove.execute(id);
    await expect(remove.execute(id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      new ArchiveContactMessage(store.messageRepository).execute(id, 2),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('bounds the page and the page size', async (): Promise<void> => {
    const { store } = setup();
    const list: MockInstance<InMemoryContactStore['messageRepository']['list']> = vi.spyOn(
      store.messageRepository,
      'list',
    );
    await new ListContactMessages(store.messageRepository).execute({
      status: null,
      page: 0,
      pageSize: 500.7,
    });
    expect(list).toHaveBeenCalledWith({ status: null, page: 1, pageSize: 50 });
  });
});

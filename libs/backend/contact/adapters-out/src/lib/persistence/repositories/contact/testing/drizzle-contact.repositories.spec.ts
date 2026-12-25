import type {
  ClaimedNotification,
  MessagePage,
  RateLimit,
  StoredReply,
} from '@vfortin/contact-application';
import { VersionMismatchError } from '@vfortin/contact-application';
import {
  ContactMessage,
  ContactReply,
  type MailContent,
  MailTemplate,
  type MailTemplateText,
  NotificationJob,
} from '@vfortin/contact-domain';
import { sql } from 'drizzle-orm';
import { fileURLToPath } from 'node:url';
import {
  type ContactDatabaseHandle,
  migrateContactDatabase,
  openContactDatabase,
} from '@internal/contact-adapters-out/lib/persistence/database/contact-database';
import {
  mailTemplates,
  messages,
  notificationJobs,
  replies,
} from '@internal/contact-adapters-out/lib/persistence/schema/contact.schema';
import {
  DrizzleContactUnitOfWork,
  DrizzleNotificationJobRepository,
  DrizzleContactMessageRepository,
  DrizzleContactReplyRepository,
  DrizzleMailTemplateRepository,
  PostgresRateLimiter,
} from '@internal/contact-adapters-out/lib/persistence/repositories/contact/drizzle-contact.repositories';

/**
 * Constant MIGRATIONS
 * @readonly
 *
 * @description
 * Contact migration directory used by the repository integration tests.
 */
const MIGRATIONS: string = fileURLToPath(
  new URL('../../../../../../../../../../apps/contact-service/migrations', import.meta.url),
);

/**
 * Constant now
 * @readonly
 *
 * @description
 * Fixed test instant for message retention, retry scheduling and lease comparisons.
 *
 * @type {Date}
 */
const now: Date = new Date('2026-11-02T10:00:00Z');

/**
 * Function later
 *
 * @description
 * Returns a date relative to the fixed test instant for retry and lease assertions.
 * @param {number} ms - Offset from `now`, in milliseconds.
 * @returns {Date} Offset date.
 */
const later: (ms: number) => Date = (ms: number): Date => new Date(now.getTime() + ms);

/**
 * Function message
 *
 * @description
 * Creates a valid persisted-domain message with the supplied identifier and fixed receipt instant.
 * @param {string} id - Message identifier.
 * @returns {ContactMessage} New contact message.
 */
const message: (id: string) => ContactMessage = (id: string): ContactMessage =>
  ContactMessage.receive({
    id,
    name: 'Camille Martin',
    email: 'camille@exemple.fr',
    subject: 'project',
    body: 'Bonjour, je cherche un développeur pour une application.',
    locale: 'fr',
    receivedAt: now,
  });

/**
 * Constant MAIL
 * @readonly
 *
 * @description
 * Mail stored by the jobs of these tests.
 *
 * @type {MailContent}
 */
const MAIL: MailContent = {
  to: { name: '', email: 'contact@exemple.test' },
  replyTo: { name: 'Camille Martin', email: 'camille@exemple.fr' },
  subject: 'Objet',
  html: '<p>Bonjour</p>',
  text: 'Bonjour',
  headers: {},
  thread: [],
};

/**
 * Function queued
 *
 * @description
 * Creates a pending notification.
 * @param {string} id - Job identifier.
 * @param {string} messageId - Message of the job.
 * @returns {NotificationJob} Job due at the fixed instant.
 */
function queued(id: string, messageId: string): NotificationJob {
  return NotificationJob.enqueue({ id, messageId, kind: 'notification', mail: MAIL }, now);
}

describe('Contact persistence (Postgres via PGlite)', (): void => {
  let handle: ContactDatabaseHandle;
  let uow: DrizzleContactUnitOfWork;
  let jobs: DrizzleNotificationJobRepository;

  beforeEach(async (): Promise<void> => {
    handle = await openContactDatabase('pglite:memory');
    await migrateContactDatabase(handle, MIGRATIONS);
    uow = new DrizzleContactUnitOfWork(handle.db);
    jobs = new DrizzleNotificationJobRepository(handle.db);
  });

  afterEach(async (): Promise<void> => {
    await handle.close();
  });

  async function submit(id: string): Promise<void> {
    await uow.run(async (repositories): Promise<void> => {
      await repositories.messages.add(message(id));
      await repositories.jobs.add(queued(`job-${id}`, id));
    });
  }

  it('rolls back the message if its notification fails (same transaction)', async (): Promise<void> => {
    await submit('m1');
    await expect(
      uow.run(async (repositories): Promise<void> => {
        await repositories.messages.add(message('m2'));

        // ID already taken: the insert fails after the message's insert.
        await repositories.jobs.add(queued('job-m1', 'm2'));
      }),
    ).rejects.toThrow();
    const ids: string[] = (await handle.db.query.messages.findMany()).map((row): string => row.id);
    expect(ids).toEqual(['m1']);
  });

  it('claims a notification for a single worker, for the duration of the lease', async (): Promise<void> => {
    await submit('m1');
    const first: ClaimedNotification[] = await jobs.claimDue(now, 10, later(60_000));
    expect(first.map((c): string[] => [c.job.id, c.message.email])).toEqual([
      ['job-m1', 'camille@exemple.fr'],
    ]);
    await expect(jobs.claimDue(now, 10, later(60_000))).resolves.toEqual([]);

    // Stopped worker: the lease expires, the notification is picked up again.
    await expect(jobs.claimDue(later(60_000), 10, later(120_000))).resolves.toHaveLength(1);
  });

  it('no longer picks up a sent notification, and releases the lease of a failure', async (): Promise<void> => {
    await submit('m1');
    await submit('m2');
    const claimed: ClaimedNotification[] = await jobs.claimDue(now, 10, later(60_000));
    for (const { job, lease } of claimed) {
      const outcome: NotificationJob =
        job.id === 'job-m1' ? job.succeeded(now, null) : job.failed('SMTP 421', now);
      await expect(jobs.save(outcome, lease)).resolves.toBe(true);
    }
    const rows: (typeof notificationJobs.$inferSelect)[] = await handle.db
      .select()
      .from(notificationJobs);
    expect(rows.every((row): boolean => row.claimedUntil === null)).toBe(true);
    await expect(jobs.claimDue(later(30_000), 10, later(90_000))).resolves.toEqual([]);
    const retried: ClaimedNotification[] = await jobs.claimDue(later(60_000), 10, later(120_000));
    expect(retried.map((c): string => c.job.id)).toEqual(['job-m2']);
  });

  it('ignores the outcome of a worker whose lease expired and was taken over', async (): Promise<void> => {
    await submit('m1');
    const [stale] = await jobs.claimDue(now, 10, later(60_000));
    const [current] = await jobs.claimDue(later(60_000), 10, later(120_000));
    if (!stale || !current) throw new Error('claim missing');
    expect(current.lease).not.toBe(stale.lease);
    await expect(jobs.save(stale.job.failed('timeout', later(61_000)), stale.lease)).resolves.toBe(
      false,
    );
    await expect(
      jobs.save(current.job.succeeded(later(62_000), 'p-1'), current.lease),
    ).resolves.toBe(true);
    const [row] = await handle.db.select().from(notificationJobs);
    expect(row).toMatchObject({
      status: 'sent',
      attempts: 1,
      claimToken: null,
      claimedUntil: null,
      providerId: 'p-1',
      mail: null,
    });
    await expect(
      jobs.save(current.job.succeeded(later(63_000), null), current.lease),
    ).resolves.toBe(false);
  });

  it('skips a notification whose message is gone', async (): Promise<void> => {
    await submit('m1');
    await handle.db.execute(
      sql`alter table contact.notification_jobs drop constraint notification_jobs_message_id_messages_id_fk`,
    );
    await handle.db.delete(messages);
    await expect(jobs.claimDue(now, 10, later(60_000))).resolves.toEqual([]);
  });

  it('deletes expired messages with their notifications', async (): Promise<void> => {
    await submit('m1');
    const repository: DrizzleContactMessageRepository = new DrizzleContactMessageRepository(
      handle.db,
    );
    await expect(repository.deleteExpired(now)).resolves.toBe(0);
    await expect(repository.deleteExpired(new Date('2029-11-02T10:00:00Z'))).resolves.toBe(1);
    await expect(handle.db.select().from(notificationJobs)).resolves.toEqual([]);
  });

  it('counts requests per window', async (): Promise<void> => {
    const limiter: PostgresRateLimiter = new PostgresRateLimiter(handle.db);
    const rule: RateLimit = { limit: 2, windowMs: 60_000 };
    await expect(limiter.consume('k', rule, now)).resolves.toBe(true);
    await expect(limiter.consume('k', rule, later(1_000))).resolves.toBe(true);
    await expect(limiter.consume('k', rule, later(2_000))).resolves.toBe(false);
    await expect(limiter.consume('other', rule, later(2_000))).resolves.toBe(true);
    await expect(limiter.consume('k', rule, later(60_000))).resolves.toBe(true);
    await limiter.purgeExpired(later(200_000));
    await expect(handle.db.query.rateLimits.findMany()).resolves.toEqual([]);
  });
});

describe('Inbox (Postgres via PGlite)', (): void => {
  let handle: ContactDatabaseHandle;
  let repository: DrizzleContactMessageRepository;

  beforeEach(async (): Promise<void> => {
    handle = await openContactDatabase('pglite:memory');
    await migrateContactDatabase(handle, MIGRATIONS);
    repository = new DrizzleContactMessageRepository(handle.db);
    await repository.add(message('old'));
    await repository.add(
      ContactMessage.receive({
        ...message('x').snapshot(),
        id: 'recent',
        receivedAt: later(1_000),
      }),
    );
  });

  afterEach(async (): Promise<void> => {
    await handle.close();
  });

  it('keeps a stable order when two messages arrive at the same time', async (): Promise<void> => {
    await repository.add(message('a-tie'));
    await repository.add(message('z-tie'));
    const first: MessagePage = await repository.list({ status: null, page: 2, pageSize: 1 });
    const second: MessagePage = await repository.list({ status: null, page: 3, pageSize: 1 });
    expect([first.items[0]?.id, second.items[0]?.id]).toEqual(['z-tie', 'old']);
  });

  it('reports a version change of a missing message as a conflict', async (): Promise<void> => {
    const current: ContactMessage | null = await repository.get('old');
    if (!current) throw new Error('message missing');
    await repository.delete('old');
    await expect(repository.save(current.archive(), 1)).rejects.toBeInstanceOf(
      VersionMismatchError,
    );
    await expect(repository.get('old')).resolves.toBeNull();
  });

  it('paginates from newest to oldest, with a status filter', async (): Promise<void> => {
    const page: MessagePage = await repository.list({ status: null, page: 1, pageSize: 1 });
    expect(page.total).toBe(2);
    expect(page.items.map((m): string => m.id)).toEqual(['recent']);
    await expect(repository.list({ status: 'read', page: 1, pageSize: 10 })).resolves.toMatchObject(
      {
        total: 0,
      },
    );
  });

  it('changes the status only once per version read', async (): Promise<void> => {
    const current: ContactMessage | null = await repository.get('old');
    if (!current) throw new Error('message missing');
    await expect(repository.save(current.markRead(), 1)).resolves.toBe(2);
    await expect(repository.save(current.archive(), 1)).rejects.toBeInstanceOf(
      VersionMismatchError,
    );
    expect((await repository.get('old'))?.status).toBe('read');
  });

  it('erases a message on request', async (): Promise<void> => {
    await expect(repository.delete('old')).resolves.toBe(true);
    await expect(repository.delete('old')).resolves.toBe(false);
  });
});

describe('Replies (Postgres via PGlite)', (): void => {
  let handle: ContactDatabaseHandle;
  let uow: DrizzleContactUnitOfWork;
  let jobs: DrizzleNotificationJobRepository;
  let repository: DrizzleContactReplyRepository;

  beforeEach(async (): Promise<void> => {
    handle = await openContactDatabase('pglite:memory');
    await migrateContactDatabase(handle, MIGRATIONS);
    uow = new DrizzleContactUnitOfWork(handle.db);
    jobs = new DrizzleNotificationJobRepository(handle.db);
    repository = new DrizzleContactReplyRepository(handle.db);
    await new DrizzleContactMessageRepository(handle.db).add(message('m1'));
  });

  afterEach(async (): Promise<void> => {
    await handle.close();
  });

  /**
   * Function reply
   *
   * @description
   * Stores a reply with its job, as the use case does.
   * @param {string} id - Reply identifier.
   * @param {number} ms - Milliseconds after the fixed instant.
   * @returns {Promise<void>} Completion after the commit.
   */
  async function reply(id: string, ms: number): Promise<void> {
    await uow.run(async (repositories): Promise<void> => {
      const current: ContactMessage | null = await repositories.messages.get('m1');
      if (!current) throw new Error('message missing');
      await repositories.messages.save(current.answer(later(ms)), current.version);
      await repositories.replies.add(
        ContactReply.compose({
          id,
          messageId: 'm1',
          subject: 'Re',
          body: 'Bonjour',
          createdAt: later(ms),
        }),
      );
      await repositories.jobs.add(
        NotificationJob.enqueue(
          { id: `job-${id}`, messageId: 'm1', kind: 'reply', replyId: id, mail: MAIL },
          later(ms),
        ),
      );
    });
  }

  it('reads the replies in order with their jobs, and the instant of the latest', async (): Promise<void> => {
    await reply('b', 1_000);
    await reply('a', 2_000);
    const stored: StoredReply[] = await repository.list('m1');
    expect(stored.map((entry): string[] => [entry.reply.id, entry.job.id])).toEqual([
      ['b', 'job-b'],
      ['a', 'job-a'],
    ]);
    expect(stored[0]?.job.snapshot().mail).toEqual(MAIL);
    const [row] = await handle.db.select().from(messages);
    expect(row).toMatchObject({ answeredAt: later(2_000), status: 'read', version: 3 });
    await expect(repository.list('m2')).resolves.toEqual([]);
  });

  it('threads the acknowledgement, then the replies that have not failed', async (): Promise<void> => {
    await jobs.add(queued('job-n', 'm1'));
    await reply('b', 1_000);
    await reply('a', 2_000);
    await jobs.add(
      NotificationJob.enqueue(
        { id: 'job-ack', messageId: 'm1', kind: 'acknowledgement', mail: MAIL },
        now,
      ),
    );
    await expect(jobs.thread('m1')).resolves.toEqual(['job-ack', 'job-b', 'job-a']);
    await handle.db.update(notificationJobs).set({ status: 'failed' });
    await expect(jobs.thread('m1')).resolves.toEqual([]);
  });

  it('queues a failed job again once', async (): Promise<void> => {
    await reply('a', 0);
    const [claim] = await jobs.claimDue(now, 1, later(60_000));
    if (!claim) throw new Error('claim missing');
    const failed: NotificationJob = claim.job.rejected('rejected:EENVELOPE-550');
    await jobs.save(failed, claim.lease);
    await expect(jobs.requeue(failed.requeued(later(1_000)))).resolves.toBe(true);
    await expect(jobs.requeue(failed.requeued(later(1_000)))).resolves.toBe(false);
    const [again] = await jobs.claimDue(later(1_000), 1, later(61_000));
    expect(again?.job.snapshot()).toMatchObject({ id: 'job-a', attempts: 0, mail: MAIL });
  });

  it('erases the replies and their mails with the message', async (): Promise<void> => {
    await reply('a', 0);
    await new DrizzleContactMessageRepository(handle.db).delete('m1');
    await expect(handle.db.select().from(replies)).resolves.toEqual([]);
    await expect(handle.db.select().from(notificationJobs)).resolves.toEqual([]);
  });
});

describe('Mail templates (Postgres via PGlite)', (): void => {
  let handle: ContactDatabaseHandle;
  let repository: DrizzleMailTemplateRepository;
  const text: MailTemplateText = {
    name: 'Relance',
    enabled: true,
    subject: { fr: 'Re', en: 'Re' },
    body: { fr: 'Bonjour {{name}}', en: 'Hello {{name}}' },
  };

  beforeEach(async (): Promise<void> => {
    handle = await openContactDatabase('pglite:memory');
    await migrateContactDatabase(handle, MIGRATIONS);
    repository = new DrizzleMailTemplateRepository(handle.db);
  });

  afterEach(async (): Promise<void> => {
    await handle.close();
  });

  it('stores, replaces and deletes a template at the version read', async (): Promise<void> => {
    const template: MailTemplate = MailTemplate.create('t1', text, 5, now);
    await expect(repository.save(template, 0)).resolves.toBe(1);
    await expect(repository.save(template, 0)).rejects.toBeInstanceOf(VersionMismatchError);
    await expect(
      repository.save(template.revise({ ...text, enabled: false }, later(1_000)), 1),
    ).resolves.toBe(2);
    await expect(repository.save(template, 1)).rejects.toBeInstanceOf(VersionMismatchError);
    const [stored] = await repository.list();
    expect(stored?.snapshot()).toEqual({
      ...template.snapshot(),
      enabled: false,
      updatedAt: later(1_000),
      version: 2,
    });
    await expect(repository.delete('t1', 1)).rejects.toBeInstanceOf(VersionMismatchError);
    await repository.delete('t1', 2);
    await expect(repository.list()).resolves.toEqual([]);
  });

  it('keeps a single template for the notification and for the acknowledgement', async (): Promise<void> => {
    const notification: MailTemplate = MailTemplate.rehydrate({
      ...MailTemplate.create('n1', text, 0, now).snapshot(),
      kind: 'notification',
      subject: { fr: 'Objet', en: null },
      body: { fr: 'Texte', en: null },
    });
    await repository.save(notification, 0);
    await expect(
      repository.save(MailTemplate.rehydrate({ ...notification.snapshot(), id: 'n2' }), 0),
    ).rejects.toBeInstanceOf(VersionMismatchError);
    await expect(handle.db.select().from(mailTemplates)).resolves.toHaveLength(1);
    expect((await repository.list())[0]?.snapshot().body).toEqual({ fr: 'Texte', en: null });
  });
});

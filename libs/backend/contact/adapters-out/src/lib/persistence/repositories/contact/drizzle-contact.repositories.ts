import {
  type ClaimedNotification,
  type ContactMessageRepository,
  type ContactReplyRepository,
  type MessagePage,
  type MessageQuery,
  VersionMismatchError,
  type ContactRepositories,
  type ContactUnitOfWork,
  type MailTemplateRepository,
  type NotificationJobRepository,
  type RateLimit,
  type RateLimiter,
  type StoredReply,
} from '@vfortin/contact-application';
import {
  ContactMessage,
  ContactReply,
  MailTemplate,
  type MailTemplateProps,
  NotificationJob,
  type NotificationJobProps,
} from '@vfortin/contact-domain';
import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNull,
  lte,
  ne,
  or,
  sql,
  type SQL,
  type SQLWrapper,
} from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import type { ContactDatabase } from '@internal/contact-adapters-out/lib/persistence/database/contact-database';
import {
  mailTemplates,
  messages,
  notificationJobs,
  rateLimits,
  replies,
} from '@internal/contact-adapters-out/lib/persistence/schema/contact.schema';

/**
 * Class DrizzleContactMessageRepository
 * @class DrizzleContactMessageRepository
 *
 * @description
 * Persists contact messages and applies optimistic version checks using Drizzle.
 */
export class DrizzleContactMessageRepository implements ContactMessageRepository {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Binds message operations to the supplied contact database handle or transaction.
   * @param {ContactDatabase} db - Drizzle database connection.
   */
  public constructor(private readonly db: ContactDatabase) {}
  // #endregion

  // #region Methods
  /**
   * Method add
   * @method add
   *
   * @description
   * Inserts the complete domain snapshot for a newly received message.
   * @param {ContactMessage} message - Message to persist.
   * @returns {Promise<void>} Completion after insertion.
   */
  public async add(message: ContactMessage): Promise<void> {
    await this.db.insert(messages).values(message.snapshot());
  }

  /**
   * Method list
   * @method list
   *
   * @description
   * Reads the matching page in stable newest-first order and counts all matching rows.
   * @param {MessageQuery} query - Status filter and normalized page selection.
   * @returns {Promise<MessagePage>} Rehydrated messages and total count.
   */
  public async list(query: MessageQuery): Promise<MessagePage> {
    const filter: SQL<unknown> | undefined =
      query.status === null ? undefined : eq(messages.status, query.status);
    const [rows, totals] = await Promise.all([
      this.db
        .select()
        .from(messages)
        .where(filter)
        .orderBy(desc(messages.receivedAt), desc(messages.id))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
      this.db.select({ total: count() }).from(messages).where(filter),
    ]);
    return {
      items: rows.map((row): ContactMessage => ContactMessage.rehydrate(row)),
      total: totals[0]?.total ?? 0,
    };
  }

  /**
   * Method get
   * @method get
   *
   * @description
   * Loads one message by identifier, returning `null` when no row exists.
   * @param {string} id - Message identifier.
   * @returns {Promise<ContactMessage | null>} Rehydrated message or `null`.
   */
  public async get(id: string): Promise<ContactMessage | null> {
    const [row] = await this.db.select().from(messages).where(eq(messages.id, id));
    return row ? ContactMessage.rehydrate(row) : null;
  }

  /**
   * Method save
   * @method save
   *
   * @description
   * Updates status and increments version atomically; a missing or stale row raises `VersionMismatchError`.
   * @param {ContactMessage} message - Transitioned domain message.
   * @param {number} expectedVersion - Version previously observed by the caller.
   * @returns {Promise<number>} Persisted incremented version.
   */
  public async save(message: ContactMessage, expectedVersion: number): Promise<number> {
    const [row] = await this.db
      .update(messages)
      .set({
        status: message.status,
        answeredAt: message.snapshot().answeredAt,
        version: sql`${messages.version} + 1`,
      })
      .where(and(eq(messages.id, message.id), eq(messages.version, expectedVersion)))
      .returning({ version: messages.version });
    if (row === undefined) {
      throw new VersionMismatchError();
    }
    return row.version;
  }

  /**
   * Method delete
   * @method delete
   *
   * @description
   * Deletes a message; the schema cascades deletion to its notification job.
   * @param {string} id - Message identifier to erase.
   * @returns {Promise<boolean>} Whether a row was removed.
   */
  public async delete(id: string): Promise<boolean> {
    const deleted: Pick<typeof messages.$inferSelect, 'id'>[] = await this.db
      .delete(messages)
      .where(eq(messages.id, id))
      .returning({ id: messages.id });
    return deleted.length === 1;
  }

  /**
   * Method deleteExpired
   * @method deleteExpired
   *
   * @description
   * Deletes messages whose purge timestamp is at or before the supplied instant; linked jobs cascade.
   * @param {Date} now - Retention comparison instant.
   * @returns {Promise<number>} Number of deleted messages.
   */
  public async deleteExpired(now: Date): Promise<number> {
    const deleted: Pick<typeof messages.$inferSelect, 'id'>[] = await this.db
      .delete(messages)
      .where(lte(messages.purgeAt, now))
      .returning({ id: messages.id });
    return deleted.length;
  }
  // #endregion
}

/**
 * Function toJob
 *
 * @description
 * Rebuilds an outbox job from its row, without the columns of the lease.
 * @param {typeof notificationJobs.$inferSelect} row - Stored job.
 * @returns {NotificationJob} Rehydrated job.
 */
function toJob(row: typeof notificationJobs.$inferSelect): NotificationJob {
  return NotificationJob.rehydrate({
    id: row.id,
    messageId: row.messageId,
    kind: row.kind,
    replyId: row.replyId,
    mail: row.mail,
    status: row.status,
    attempts: row.attempts,
    nextAttemptAt: row.nextAttemptAt,
    lastError: row.lastError,
    sentAt: row.sentAt,
    providerId: row.providerId,
  });
}

/**
 * Class DrizzleNotificationJobRepository
 * @class DrizzleNotificationJobRepository
 *
 * @description
 * Stores notification outbox jobs and atomically claims due work with lease tokens.
 */
export class DrizzleNotificationJobRepository implements NotificationJobRepository {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Binds outbox operations to the supplied contact database handle or transaction.
   * @param {ContactDatabase} db - Drizzle database connection.
   */
  public constructor(private readonly db: ContactDatabase) {}
  // #endregion

  // #region Methods
  /**
   * Method add
   * @method add
   *
   * @description
   * Inserts a new job with no active worker lease.
   * @param {NotificationJob} job - New outbox job.
   * @returns {Promise<void>} Completion after insertion.
   */
  public async add(job: NotificationJob): Promise<void> {
    await this.db
      .insert(notificationJobs)
      .values({ ...job.snapshot(), claimedUntil: null, claimToken: null });
  }

  /**
   * Method claimDue
   * @method claimDue
   *
   * @description
   * Locks due rows with `SKIP LOCKED`, assigns a shared lease token, then loads associated messages.
   * Expired leases make jobs eligible for another worker; missing messages are omitted.
   * @param {Date} now - Current instant for due and lease-expiry checks.
   * @param {number} limit - Maximum number of jobs to claim.
   * @param {Date} leaseUntil - Instant at which an unrecorded claim can be reclaimed.
   * @returns {Promise<ClaimedNotification[]>} Claimed jobs and their message snapshots.
   */
  public async claimDue(
    now: Date,
    limit: number,
    leaseUntil: Date,
  ): Promise<ClaimedNotification[]> {
    // Atomic claim: two workers never take the same row (SKIP LOCKED), and an expired lease
    // releases the notification of a stopped worker.
    const due = this.db
      .select({ id: notificationJobs.id })
      .from(notificationJobs)
      .where(
        and(
          eq(notificationJobs.status, 'pending'),
          lte(notificationJobs.nextAttemptAt, now),
          or(isNull(notificationJobs.claimedUntil), lte(notificationJobs.claimedUntil, now)),
        ),
      )
      .orderBy(asc(notificationJobs.nextAttemptAt))
      .limit(limit)
      .for('update', { skipLocked: true }) satisfies SQLWrapper;
    const lease: string = randomUUID();
    const claimed: (typeof notificationJobs.$inferSelect)[] = await this.db
      .update(notificationJobs)
      .set({ claimedUntil: leaseUntil, claimToken: lease })
      .where(inArray(notificationJobs.id, due))
      .returning();
    if (claimed.length === 0) {
      return [];
    }
    const rows: (typeof messages.$inferSelect)[] = await this.db
      .select()
      .from(messages)
      .where(
        inArray(
          messages.id,
          claimed.map((job): string => job.messageId),
        ),
      );
    const byId: Map<string, typeof messages.$inferSelect> = new Map(
      rows.map((row: typeof messages.$inferSelect): [string, typeof messages.$inferSelect] => [
        row.id,
        row,
      ]),
    );
    return claimed.flatMap((row: typeof notificationJobs.$inferSelect): ClaimedNotification[] => {
      const message: typeof messages.$inferSelect | undefined = byId.get(row.messageId);
      return message ? [{ job: toJob(row), message, lease }] : [];
    });
  }

  /**
   * Method save
   * @method save
   *
   * @description
   * Persists the delivery result only while the supplied lease token still owns the job.
   * @param {NotificationJob} job - Updated attempt state to persist.
   * @param {string} lease - Claim token returned by `claimDue`.
   * @returns {Promise<boolean>} Whether the token still owned and updated the job.
   */
  public async save(job: NotificationJob, lease: string): Promise<boolean> {
    const state: NotificationJobProps = job.snapshot();
    const updated: Pick<typeof notificationJobs.$inferSelect, 'id'>[] = await this.db
      .update(notificationJobs)
      .set({
        status: state.status,
        attempts: state.attempts,
        nextAttemptAt: state.nextAttemptAt,
        lastError: state.lastError,
        sentAt: state.sentAt,
        mail: state.mail,
        providerId: state.providerId,
        claimedUntil: null,
        claimToken: null,
      })
      .where(and(eq(notificationJobs.id, state.id), eq(notificationJobs.claimToken, lease)))
      .returning({ id: notificationJobs.id });
    return updated.length === 1;
  }

  /**
   * Method requeue
   * @method requeue
   *
   * @description
   * Resets a failed job in one conditional update, so that two requests queue it once.
   * @param {NotificationJob} job - Requeued job.
   * @returns {Promise<boolean>} Whether the stored job was still failed.
   */
  public async requeue(job: NotificationJob): Promise<boolean> {
    const state: NotificationJobProps = job.snapshot();
    const updated: Pick<typeof notificationJobs.$inferSelect, 'id'>[] = await this.db
      .update(notificationJobs)
      .set({
        status: state.status,
        attempts: state.attempts,
        nextAttemptAt: state.nextAttemptAt,
        lastError: state.lastError,
        claimedUntil: null,
        claimToken: null,
      })
      .where(and(eq(notificationJobs.id, state.id), eq(notificationJobs.status, 'failed')))
      .returning({ id: notificationJobs.id });
    return updated.length === 1;
  }

  /**
   * Method thread
   * @method thread
   *
   * @description
   * Reads the keys of the mails sent or queued to the author of a message.
   * @param {string} messageId - Message of the conversation.
   * @returns {Promise<string[]>} Acknowledgement first, then the replies in order.
   */
  public async thread(messageId: string): Promise<string[]> {
    const rows: Pick<typeof notificationJobs.$inferSelect, 'id'>[] = await this.db
      .select({ id: notificationJobs.id })
      .from(notificationJobs)
      .leftJoin(replies, eq(replies.id, notificationJobs.replyId))
      .where(
        and(
          eq(notificationJobs.messageId, messageId),
          ne(notificationJobs.kind, 'notification'),
          ne(notificationJobs.status, 'failed'),
        ),
      )
      .orderBy(sql`${replies.createdAt} asc nulls first`, asc(notificationJobs.id));
    return rows.map((row): string => row.id);
  }
  // #endregion
}

/**
 * Class DrizzleContactReplyRepository
 * @class DrizzleContactReplyRepository
 *
 * @description
 * Stores the replies and reads each one with its outbox job.
 */
export class DrizzleContactReplyRepository implements ContactReplyRepository {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Uses a root database or a transaction.
   * @param {ContactDatabase} db - Contact database executor.
   */
  public constructor(private readonly db: ContactDatabase) {}
  // #endregion

  // #region Methods
  /**
   * Method add
   * @method add
   *
   * @description
   * Inserts a reply.
   * @param {ContactReply} reply - Reply to insert.
   * @returns {Promise<void>} Completion after insertion.
   */
  public async add(reply: ContactReply): Promise<void> {
    await this.db.insert(replies).values(reply.snapshot());
  }

  /**
   * Method list
   * @method list
   *
   * @description
   * Reads the replies of a message with their jobs.
   * @param {string} messageId - Answered message.
   * @returns {Promise<StoredReply[]>} Replies, oldest first.
   */
  public async list(messageId: string): Promise<StoredReply[]> {
    const rows: {
      reply: typeof replies.$inferSelect;
      job: typeof notificationJobs.$inferSelect;
    }[] = await this.db
      .select({ reply: replies, job: notificationJobs })
      .from(replies)
      .innerJoin(notificationJobs, eq(notificationJobs.replyId, replies.id))
      .where(eq(replies.messageId, messageId))
      .orderBy(asc(replies.createdAt), asc(replies.id));
    return rows.map(({ reply, job }): StoredReply => ({
      reply: ContactReply.rehydrate(reply),
      job: toJob(job),
    }));
  }
  // #endregion
}

/**
 * Class DrizzleMailTemplateRepository
 * @class DrizzleMailTemplateRepository
 *
 * @description
 * Stores the templates of the owner under an optimistic lock.
 */
export class DrizzleMailTemplateRepository implements MailTemplateRepository {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Uses a root database or a transaction.
   * @param {ContactDatabase} db - Contact database executor.
   */
  public constructor(private readonly db: ContactDatabase) {}
  // #endregion

  // #region Methods
  /**
   * Method list
   * @method list
   *
   * @description
   * Reads the stored templates.
   * @returns {Promise<MailTemplate[]>} Stored templates, built-in texts excluded.
   */
  public async list(): Promise<MailTemplate[]> {
    const rows: (typeof mailTemplates.$inferSelect)[] = await this.db.select().from(mailTemplates);
    return rows.map(({ subjectFr, subjectEn, bodyFr, bodyEn, ...row }): MailTemplate =>
      MailTemplate.rehydrate({
        ...row,
        subject: { fr: subjectFr, en: subjectEn },
        body: { fr: bodyFr, en: bodyEn },
      }),
    );
  }

  /**
   * Method save
   * @method save
   *
   * @description
   * Inserts a template at version 1, or replaces the stored one when its version is the expected one.
   * @param {MailTemplate} template - Template to write.
   * @param {number} expectedVersion - Version read before the change, 0 when nothing was stored.
   * @returns {Promise<number>} Stored version.
   * @throws {VersionMismatchError} When another save came first.
   */
  public async save(template: MailTemplate, expectedVersion: number): Promise<number> {
    const props: MailTemplateProps = template.snapshot();
    const values: Omit<typeof mailTemplates.$inferInsert, 'id' | 'kind' | 'version'> = {
      name: props.name,
      enabled: props.enabled,
      subjectFr: props.subject.fr,
      subjectEn: props.subject.en,
      bodyFr: props.body.fr,
      bodyEn: props.body.en,
      position: props.position,
      updatedAt: props.updatedAt ?? new Date(),
    };
    const [row] =
      expectedVersion === 0
        ? await this.db
            .insert(mailTemplates)
            .values({ id: props.id, kind: props.kind, ...values })
            .onConflictDoNothing()
            .returning({ version: mailTemplates.version })
        : await this.db
            .update(mailTemplates)
            .set({ ...values, version: sql`${mailTemplates.version} + 1` })
            .where(and(eq(mailTemplates.id, props.id), eq(mailTemplates.version, expectedVersion)))
            .returning({ version: mailTemplates.version });
    if (row === undefined) {
      throw new VersionMismatchError('The template was modified in the meantime; reload it.');
    }
    return row.version;
  }

  /**
   * Method delete
   * @method delete
   *
   * @description
   * Deletes a template when its version is the expected one.
   * @param {string} id - Template identifier.
   * @param {number} expectedVersion - Version read before the deletion.
   * @returns {Promise<void>} Completion after deletion.
   * @throws {VersionMismatchError} When another change came first.
   */
  public async delete(id: string, expectedVersion: number): Promise<void> {
    const deleted: Pick<typeof mailTemplates.$inferSelect, 'id'>[] = await this.db
      .delete(mailTemplates)
      .where(and(eq(mailTemplates.id, id), eq(mailTemplates.version, expectedVersion)))
      .returning({ id: mailTemplates.id });
    if (deleted.length === 0) {
      throw new VersionMismatchError('The template was modified in the meantime; reload it.');
    }
  }
  // #endregion
}

/**
 * Class DrizzleContactUnitOfWork
 * @class DrizzleContactUnitOfWork
 *
 * @description
 * Runs contact message and notification repository operations in one Postgres transaction.
 */
export class DrizzleContactUnitOfWork implements ContactUnitOfWork {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Stores the database handle used to create transaction-scoped repositories.
   * @param {ContactDatabase} db - Drizzle database connection.
   */
  public constructor(private readonly db: ContactDatabase) {}
  // #endregion

  // #region Methods
  /**
   * Method run
   * @method run
   *
   * @description
   * Runs the callback with repositories bound to one transaction and returns its result.
   * @template T - Result produced by the transactional callback.
   * @param {(repositories: ContactRepositories) => Promise<T>} work - Transactional application operation.
   * @returns {Promise<T>} Callback result after commit; callback failure rejects and rolls back.
   */
  public run<T>(work: (repositories: ContactRepositories) => Promise<T>): Promise<T> {
    return this.db.transaction((tx): Promise<T> =>
      work({
        messages: new DrizzleContactMessageRepository(tx),
        jobs: new DrizzleNotificationJobRepository(tx),
        replies: new DrizzleContactReplyRepository(tx),
      }),
    );
  }
  // #endregion
}

/**
 * Class PostgresRateLimiter
 * @class PostgresRateLimiter
 *
 * @description
 * Implements shared fixed-window origin limits with atomic Postgres upserts across service instances.
 */
export class PostgresRateLimiter implements RateLimiter {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Stores the database connection used for counter upserts and expiry cleanup.
   * @param {ContactDatabase} db - Drizzle database connection.
   */
  public constructor(private readonly db: ContactDatabase) {}
  // #endregion

  // #region Methods
  /**
   * Method consume
   * @method consume
   *
   * @description
   * Atomically increments the key's active window or starts a new one when its expiry has passed.
   * @param {string} key - Privacy-preserving origin fingerprint.
   * @param {RateLimit} rule - Limit and window duration.
   * @param {Date} now - Instant used to evaluate and begin the window.
   * @returns {Promise<boolean>} Whether the resulting count remains within the configured limit.
   */
  public async consume(key: string, rule: RateLimit, now: Date): Promise<boolean> {
    const expiresAt: Date = new Date(now.getTime() + rule.windowMs);
    const [row] = await this.db
      .insert(rateLimits)
      .values({ key, count: 1, expiresAt })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          count: sql`case when ${rateLimits.expiresAt} <= ${now} then 1 else ${rateLimits.count} + 1 end`,
          expiresAt: sql`case when ${rateLimits.expiresAt} <= ${now} then ${expiresAt} else ${rateLimits.expiresAt} end`,
        },
      })
      .returning({ count: rateLimits.count });
    return (row?.count ?? 1) <= rule.limit;
  }

  /**
   * Method purgeExpired
   * @method purgeExpired
   *
   * @description
   * Deletes fixed-window counters whose expiry is at or before the supplied instant.
   * @param {Date} now - Expiry comparison instant.
   * @returns {Promise<void>} Completion after stale counters are removed.
   */
  public async purgeExpired(now: Date): Promise<void> {
    await this.db.delete(rateLimits).where(lte(rateLimits.expiresAt, now));
  }
  // #endregion
}

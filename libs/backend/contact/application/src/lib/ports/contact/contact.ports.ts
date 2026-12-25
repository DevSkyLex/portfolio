import type {
  ContactMessage,
  ContactMessageProps,
  ContactMessageStatus,
  ContactReply,
  MailContent,
  MailTemplate,
  NotificationJob,
} from '@vfortin/contact-domain';

/**
 * Interface MessagePage
 * @interface MessagePage
 *
 * @description
 * One page of inbox messages and the total count matching its filter.
 */
export interface MessagePage {
  // #region Properties
  /**
   * Property items
   * @readonly
   *
   * @description
   * Messages in this page in repository-defined newest-first order.
   *
   * @type {readonly ContactMessage[]}
   */
  readonly items: readonly ContactMessage[];

  /**
   * Property total
   * @readonly
   *
   * @description
   * Total number of messages matching the query across all pages.
   *
   * @type {number}
   */
  readonly total: number;
  // #endregion
}

/**
 * Interface MessageQuery
 * @interface MessageQuery
 *
 * @description
 * Administrator inbox filter and pagination request passed to the repository.
 */
export interface MessageQuery {
  // #region Properties
  /**
   * Property status
   * @readonly
   *
   * @description
   * Optional inbox state filter; `null` includes every status.
   *
   * @type {ContactMessageStatus | null}
   */
  readonly status: ContactMessageStatus | null;

  /**
   * Property page
   * @readonly
   *
   * @description
   * One-based page number requested from the repository.
   *
   * @type {number}
   */
  readonly page: number;

  /**
   * Property pageSize
   * @readonly
   *
   * @description
   * Maximum number of messages requested in this page.
   *
   * @type {number}
   */
  readonly pageSize: number;
  // #endregion
}

/**
 * Interface ContactMessageRepository
 * @interface ContactMessageRepository
 *
 * @description
 * Port for inbox persistence, optimistic status writes, erasure and retention cleanup.
 */
export interface ContactMessageRepository {
  // #region Methods
  /**
   * Method add
   * @method add
   *
   * @description
   * Persists a newly accepted message.
   * @param {ContactMessage} message - Message to insert.
   * @returns {Promise<void>} Completion after insertion.
   */
  add(message: ContactMessage): Promise<void>;

  /**
   * Method list
   * @method list
   *
   * @description
   * Returns a stable newest-first page and total matching count.
   * @param {MessageQuery} query - Filter and pagination selection.
   * @returns {Promise<MessagePage>} Matching page and total.
   */
  list(query: MessageQuery): Promise<MessagePage>;

  /**
   * Method get
   * @method get
   *
   * @description
   * Loads one message by identifier.
   * @param {string} id - Message identifier.
   * @returns {Promise<ContactMessage | null>} Message or `null` when absent.
   */
  get(id: string): Promise<ContactMessage | null>;

  /**
   * Method save
   * @method save
   *
   * @description
   * Persists a transition only when the expected version still matches, returning the next version.
   * @param {ContactMessage} message - Transitioned message.
   * @param {number} expectedVersion - Version observed before the transition.
   * @returns {Promise<number>} New persisted version; stale writes reject with a version conflict.
   */
  save(message: ContactMessage, expectedVersion: number): Promise<number>;

  /**
   * Method delete
   * @method delete
   *
   * @description
   * Erases a message and its linked notification records.
   * @param {string} id - Message identifier.
   * @returns {Promise<boolean>} Whether the message existed and was deleted.
   */
  delete(id: string): Promise<boolean>;

  /**
   * Method deleteExpired
   * @method deleteExpired
   *
   * @description
   * Deletes messages whose retention deadline has elapsed and cascades to their notifications.
   * @param {Date} now - Retention comparison instant.
   * @returns {Promise<number>} Number of deleted messages.
   */
  deleteExpired(now: Date): Promise<number>;
  // #endregion
}

/**
 * Interface ClaimedNotification
 * @interface ClaimedNotification
 *
 * @description
 * Job claim, message snapshot and lease token returned to a notification worker.
 */
export interface ClaimedNotification {
  // #region Properties
  /**
   * Property job
   * @readonly
   *
   * @description
   * Claimed outbox job whose outcome the worker must record.
   *
   * @type {NotificationJob}
   */
  readonly job: NotificationJob;

  /**
   * Property message
   * @readonly
   *
   * @description
   * Message of the job, needed to render a notification queued before mails were stored.
   *
   * @type {ContactMessageProps}
   */
  readonly message: ContactMessageProps;

  /**
   * Property lease
   * @readonly
   *
   * @description
   * Claim token required to record the job outcome before the lease expires.
   *
   * @type {string}
   */
  readonly lease: string;
  // #endregion
}

/**
 * Interface NotificationJobRepository
 * @interface NotificationJobRepository
 *
 * @description
 * Port for writing notification jobs, claiming due work and recording lease-owned outcomes.
 */
export interface NotificationJobRepository {
  // #region Methods
  /**
   * Method add
   * @method add
   *
   * @description
   * Persists a newly scheduled notification job.
   * @param {NotificationJob} job - Job to insert.
   * @returns {Promise<void>} Completion after insertion.
   */
  add(job: NotificationJob): Promise<void>;

  /**
   * Method claimDue
   * @method claimDue
   *
   * @description
   * Atomically claims due notifications with a lease; expired claims become available after worker failure.
   * @param {Date} now - Current instant used to select due jobs and expired leases.
   * @param {number} limit - Maximum number of jobs to claim.
   * @param {Date} leaseUntil - Instant at which an unrecorded claim can be reclaimed.
   *
   * @returns {Promise<ClaimedNotification[]>} Claimed jobs with the message snapshot and lease token.
   */
  claimDue(now: Date, limit: number, leaseUntil: Date): Promise<ClaimedNotification[]>;

  /**
   * Method save
   * @method save
   *
   * @description
   * Records an attempt and releases the lease only while its token remains current.
   * @param {NotificationJob} job - Updated attempt state to persist.
   * @param {string} lease - Token returned by `claimDue`.
   *
   * @returns {Promise<boolean>} Whether this lease still owned the job and recorded the outcome.
   */
  save(job: NotificationJob, lease: string): Promise<boolean>;

  /**
   * Method requeue
   * @method requeue
   *
   * @description
   * Stores a job put back in the outbox, only while the stored one is still failed.
   * @param {NotificationJob} job - Requeued job.
   *
   * @returns {Promise<boolean>} Whether the job was requeued by this call.
   */
  requeue(job: NotificationJob): Promise<boolean>;

  /**
   * Method thread
   * @method thread
   *
   * @description
   * Lists the mails already addressed to the author of a message, for the threading headers.
   * @param {string} messageId - Message of the conversation.
   *
   * @returns {Promise<string[]>} Keys of the acknowledgement and replies that have not failed, oldest first.
   */
  thread(messageId: string): Promise<string[]>;
  // #endregion
}

/**
 * Interface StoredReply
 * @interface StoredReply
 *
 * @description
 * Reply with the job that delivers it, from which its state is read.
 */
export interface StoredReply {
  // #region Properties
  /**
   * Property reply
   * @readonly
   *
   * @description
   * Text sent to the author of the message.
   *
   * @type {ContactReply}
   */
  readonly reply: ContactReply;

  /**
   * Property job
   * @readonly
   *
   * @description
   * Outbox job of the reply.
   *
   * @type {NotificationJob}
   */
  readonly job: NotificationJob;
  // #endregion
}

/**
 * Interface ContactReplyRepository
 * @interface ContactReplyRepository
 *
 * @description
 * Port for the replies of a message; they disappear with it.
 */
export interface ContactReplyRepository {
  // #region Methods
  /**
   * Method add
   * @method add
   *
   * @description
   * Persists a reply; its job is written in the same transaction.
   * @param {ContactReply} reply - Reply to insert.
   * @returns {Promise<void>} Completion after insertion.
   */
  add(reply: ContactReply): Promise<void>;

  /**
   * Method list
   * @method list
   *
   * @description
   * Reads the replies of a message with their jobs.
   * @param {string} messageId - Answered message.
   * @returns {Promise<StoredReply[]>} Replies, oldest first.
   */
  list(messageId: string): Promise<StoredReply[]>;
  // #endregion
}

/**
 * Interface MailTemplateRepository
 * @interface MailTemplateRepository
 *
 * @description
 * Port for the templates the owner changed or created; the built-in texts are not stored.
 */
export interface MailTemplateRepository {
  // #region Methods
  /**
   * Method list
   * @method list
   *
   * @description
   * Reads the stored templates in no particular order.
   * @returns {Promise<MailTemplate[]>} Stored templates.
   */
  list(): Promise<MailTemplate[]>;

  /**
   * Method save
   * @method save
   *
   * @description
   * Inserts a template expected at version 0, or replaces the one stored at the expected version.
   * @param {MailTemplate} template - Template to write.
   * @param {number} expectedVersion - Version read before the change.
   * @returns {Promise<number>} Stored version.
   * @throws {VersionMismatchError} When the stored version is another one.
   */
  save(template: MailTemplate, expectedVersion: number): Promise<number>;

  /**
   * Method delete
   * @method delete
   *
   * @description
   * Deletes the stored template at the expected version.
   * @param {string} id - Template identifier.
   * @param {number} expectedVersion - Version read before the deletion.
   * @returns {Promise<void>} Completion after deletion.
   * @throws {VersionMismatchError} When the stored version is another one.
   */
  delete(id: string, expectedVersion: number): Promise<void>;
  // #endregion
}

/**
 * Interface ContactRepositories
 * @interface ContactRepositories
 *
 * @description
 * Transaction-scoped repositories that persist messages, replies and their outbox jobs.
 */
export interface ContactRepositories {
  // #region Properties
  /**
   * Property messages
   * @readonly
   *
   * @description
   * Message repository participating in the current unit-of-work transaction.
   *
   * @type {ContactMessageRepository}
   */
  readonly messages: ContactMessageRepository;

  /**
   * Property jobs
   * @readonly
   *
   * @description
   * Notification outbox repository participating in the current transaction.
   *
   * @type {NotificationJobRepository}
   */
  readonly jobs: NotificationJobRepository;

  /**
   * Property replies
   * @readonly
   *
   * @description
   * Reply repository participating in the current transaction.
   *
   * @type {ContactReplyRepository}
   */
  readonly replies: ContactReplyRepository;
  // #endregion
}

/**
 * Interface ContactUnitOfWork
 * @interface ContactUnitOfWork
 *
 * @description
 * Port that runs related message and notification writes atomically.
 */
export interface ContactUnitOfWork {
  // #region Methods
  /**
   * Method run
   * @method run
   *
   * @description
   * Runs repository operations atomically, rolling back all writes when the callback rejects.
   * @template T - Result returned by the transactional callback.
   * @param {(repositories: ContactRepositories) => Promise<T>} work - Operations to execute in the transaction.
   * @returns {Promise<T>} Callback result after commit.
   */
  run<T>(work: (repositories: ContactRepositories) => Promise<T>): Promise<T>;
  // #endregion
}

/**
 * Interface OutgoingMail
 * @interface OutgoingMail
 *
 * @description
 * Mail handed to the transport, with the key that identifies it on every attempt.
 */
export interface OutgoingMail extends MailContent {
  // #region Properties
  /**
   * Property key
   * @readonly
   *
   * @description
   * Identifier of the job: the transport derives its message or idempotency identifier from it.
   *
   * @type {string}
   */
  readonly key: string;
  // #endregion
}

/**
 * Interface MailReceipt
 * @interface MailReceipt
 *
 * @description
 * Answer of a transport that accepted a mail.
 */
export interface MailReceipt {
  // #region Properties
  /**
   * Property providerId
   * @readonly
   *
   * @description
   * Identifier given by the provider, or `null` when it gives none.
   *
   * @type {string | null}
   */
  readonly providerId: string | null;
  // #endregion
}

/**
 * Interface MailSender
 * @interface MailSender
 *
 * @description
 * Port of the outgoing mail transport.
 */
export interface MailSender {
  // #region Methods
  /**
   * Method send
   * @method send
   *
   * @description
   * Hands the mail to the transport.
   * @param {OutgoingMail} mail - Complete mail.
   * @returns {Promise<MailReceipt>} Answer once the transport accepted the mail.
   * @throws {MailDeliveryError} When the transport refuses the mail or cannot be reached.
   */
  send(mail: OutgoingMail): Promise<MailReceipt>;
  // #endregion
}

/**
 * Interface RateLimit
 * @interface RateLimit
 *
 * @description
 * Request allowance and duration used by the contact origin rate limiter.
 */
export interface RateLimit {
  // #region Properties
  /**
   * Property limit
   * @readonly
   *
   * @description
   * Maximum allowed requests in one active window.
   *
   * @type {number}
   */
  readonly limit: number;

  /**
   * Property windowMs
   * @readonly
   *
   * @description
   * Duration of each fixed rate-limit window, in milliseconds.
   *
   * @type {number}
   */
  readonly windowMs: number;
  // #endregion
}

/**
 * Interface RateLimiter
 * @interface RateLimiter
 *
 * @description
 * Port for shared per-key fixed-window counting and expiry cleanup.
 */
export interface RateLimiter {
  // #region Methods
  /**
   * Method consume
   * @method consume
   *
   * @description
   * Increments the active key window and reports whether the resulting count remains allowed.
   * @param {string} key - Privacy-preserving origin key.
   * @param {RateLimit} rule - Maximum count and window duration.
   * @param {Date} now - Instant used to evaluate the window.
   * @returns {Promise<boolean>} Whether the request is within the configured limit.
   */
  consume(key: string, rule: RateLimit, now: Date): Promise<boolean>;

  /**
   * Method purgeExpired
   * @method purgeExpired
   *
   * @description
   * Removes counters whose fixed windows have ended.
   * @param {Date} now - Expiry comparison instant.
   * @returns {Promise<void>} Completion after expired counters are removed.
   */
  purgeExpired(now: Date): Promise<void>;
  // #endregion
}

/**
 * Interface Clock
 * @interface Clock
 *
 * @description
 * Supplies time to application rules without binding them to the system clock.
 */
export interface Clock {
  // #region Methods
  /**
   * Method now
   * @method now
   *
   * @description
   * Reads the current instant from the configured time source.
   * @returns {Date} Current instant.
   */
  now(): Date;
  // #endregion
}

/**
 * Interface IdGenerator
 * @interface IdGenerator
 *
 * @description
 * Supplies identifiers without binding application use cases to a generation library.
 */
export interface IdGenerator {
  // #region Methods
  /**
   * Method next
   * @method next
   *
   * @description
   * Generates a fresh identifier for a persisted message or job.
   * @returns {string} Generated identifier.
   */
  next(): string;
  // #endregion
}

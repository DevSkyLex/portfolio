import { DomainError, InvalidValueError } from '@internal/contact-domain/lib/errors/domain-error';
import type { MailContent } from '@internal/contact-domain/lib/mail/mail-content';

/**
 * Type NotificationJobStatus
 * @type NotificationJobStatus
 *
 * @description
 * Persisted outcome state of a mail delivery.
 *
 * @type {'pending' | 'sent' | 'failed'}
 */
export type NotificationJobStatus = 'pending' | 'sent' | 'failed';

/**
 * Type NotificationJobKind
 * @type NotificationJobKind
 *
 * @description
 * Mail carried by a job: the notification of the owner, the automatic acknowledgement or a reply.
 *
 * @type {'notification' | 'acknowledgement' | 'reply'}
 */
export type NotificationJobKind = 'notification' | 'acknowledgement' | 'reply';

/**
 * Type DeliveryFailure
 * @type DeliveryFailure
 *
 * @description
 * Why a mail did not leave: the transport could not be reached, refused the mail, reached its quota, or
 * cannot tell whether an earlier attempt was delivered.
 *
 * @type {'unreachable' | 'rejected' | 'quota' | 'uncertain'}
 */
export type DeliveryFailure = 'unreachable' | 'rejected' | 'quota' | 'uncertain';

/**
 * Constant DELIVERY_FAILURES
 * @readonly
 *
 * @description
 * Known failures, used to read back the one recorded in a job.
 *
 * @type {readonly DeliveryFailure[]}
 */
const DELIVERY_FAILURES: readonly DeliveryFailure[] = [
  'unreachable',
  'rejected',
  'quota',
  'uncertain',
];

/**
 * Constant MAX_ATTEMPTS
 * @readonly
 *
 * @description
 * Maximum delivery attempts before a job is permanently marked failed; its message remains stored.
 *
 * @type {number}
 */
export const MAX_ATTEMPTS: number = 8;

/**
 * Constant MINUTE
 * @readonly
 *
 * @description
 * Milliseconds in one minute, used as the base unit for notification retry delays.
 *
 * @type {number}
 */
const MINUTE: number = 60_000;

/**
 * Constant MAX_DELAY
 * @readonly
 *
 * @description
 * Upper bound for exponential notification retries, in milliseconds.
 *
 * @type {number}
 */
const MAX_DELAY: number = 6 * 60 * MINUTE;

/**
 * Interface NotificationJobProps
 * @interface NotificationJobProps
 *
 * @description
 * Persisted outbox state needed to schedule, retry and report a notification delivery.
 */
export interface NotificationJobProps {
  // #region Properties
  /**
   * Property id
   * @readonly
   *
   * @description
   * Stable identifier of the outbox job.
   *
   * @type {string}
   */
  readonly id: string;

  /**
   * Property messageId
   * @readonly
   *
   * @description
   * Identifier of the contact message this job delivers.
   *
   * @type {string}
   */
  readonly messageId: string;

  /**
   * Property status
   * @readonly
   *
   * @description
   * Current delivery outcome state.
   *
   * @type {NotificationJobStatus}
   */
  readonly status: NotificationJobStatus;

  /**
   * Property attempts
   * @readonly
   *
   * @description
   * Number of delivery attempts already recorded.
   *
   * @type {number}
   */
  readonly attempts: number;

  /**
   * Property nextAttemptAt
   * @readonly
   *
   * @description
   * Earliest instant at which a pending job can be claimed again.
   *
   * @type {Date}
   */
  readonly nextAttemptAt: Date;

  /**
   * Property lastError
   * @readonly
   *
   * @description
   * Most recent failure as `<failure>:<code>`, or `null`. It never holds the text of the transport, which can
   * quote an address or the mail itself.
   *
   * @type {string | null}
   */
  readonly lastError: string | null;

  /**
   * Property sentAt
   * @readonly
   *
   * @description
   * Delivery completion instant, or `null` until a send succeeds.
   *
   * @type {Date | null}
   */
  readonly sentAt: Date | null;

  /**
   * Property kind
   * @readonly
   *
   * @description
   * Mail carried by the job.
   *
   * @type {NotificationJobKind}
   */
  readonly kind: NotificationJobKind;

  /**
   * Property replyId
   * @readonly
   *
   * @description
   * Reply carried by the job, `null` for the other kinds.
   *
   * @type {string | null}
   */
  readonly replyId: string | null;

  /**
   * Property mail
   * @readonly
   *
   * @description
   * Mail to send, dropped once sent. It is `null` on a pending notification queued before mails were
   * stored: that one is rendered from its message.
   *
   * @type {MailContent | null}
   */
  readonly mail: MailContent | null;

  /**
   * Property providerId
   * @readonly
   *
   * @description
   * Identifier given by the mail provider, to find the mail in its log.
   *
   * @type {string | null}
   */
  readonly providerId: string | null;
  // #endregion
}

/**
 * Interface EnqueueMail
 * @interface EnqueueMail
 *
 * @description
 * Mail to put in the outbox with the message it belongs to.
 */
export interface EnqueueMail {
  // #region Properties
  /**
   * Property id
   * @readonly
   *
   * @description
   * Identifier of the job, also the key that makes repeated sends recognizable.
   *
   * @type {string}
   */
  readonly id: string;

  /**
   * Property messageId
   * @readonly
   *
   * @description
   * Contact message the mail belongs to.
   *
   * @type {string}
   */
  readonly messageId: string;

  /**
   * Property kind
   * @readonly
   *
   * @description
   * Mail carried by the job.
   *
   * @type {NotificationJobKind}
   */
  readonly kind: NotificationJobKind;

  /**
   * Property replyId
   * @readonly
   *
   * @description
   * Reply carried by the job, absent for the other kinds.
   *
   * @type {string | undefined}
   */
  readonly replyId?: string;

  /**
   * Property mail
   * @readonly
   *
   * @description
   * Complete mail, identical on every attempt.
   *
   * @type {MailContent}
   */
  readonly mail: MailContent;
  // #endregion
}

/**
 * Function retryDelay
 *
 * @description
 * Calculates an exponential retry delay starting at one minute and capped at six hours.
 * @param {number} attempts - One-based number of failed attempts, including the attempt just completed.
 * @returns {number} Delay until the next attempt, in milliseconds.
 */
export function retryDelay(attempts: number): number {
  return Math.min(2 ** Math.max(attempts - 1, 0) * MINUTE, MAX_DELAY);
}

/**
 * Class NotificationJob
 * @class NotificationJob
 *
 * @description
 * Models the outbox lifecycle of one mail; delivery is at least once because expired leases are retried.
 */
export class NotificationJob {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Stores the immutable state of a new or rehydrated outbox job.
   * @param {NotificationJobProps} props - Complete persisted job state.
   */
  private constructor(private readonly props: NotificationJobProps) {}
  // #endregion

  // #region Methods
  /**
   * Method enqueue
   * @method enqueue
   *
   * @description
   * Creates a pending job due immediately.
   * @param {EnqueueMail} input - Mail and its message.
   * @param {Date} now - Initial due instant.
   * @returns {NotificationJob} Pending job with no delivery attempts.
   */
  public static enqueue(input: EnqueueMail, now: Date): NotificationJob {
    return new NotificationJob({
      id: input.id,
      messageId: input.messageId,
      kind: input.kind,
      replyId: input.replyId ?? null,
      mail: input.mail,
      status: 'pending',
      attempts: 0,
      nextAttemptAt: now,
      lastError: null,
      sentAt: null,
      providerId: null,
    });
  }

  /**
   * Method rehydrate
   * @method rehydrate
   *
   * @description
   * Reconstructs a stored job after validating its persisted attempt count.
   * @param {NotificationJobProps} props - Stored job fields.
   * @returns {NotificationJob} Rehydrated outbox job.
   * @throws {InvalidValueError} When the attempt count is negative or not an integer.
   */
  public static rehydrate(props: NotificationJobProps): NotificationJob {
    if (!Number.isInteger(props.attempts) || props.attempts < 0) {
      throw new InvalidValueError('attempts', 'positive integer expected');
    }
    return new NotificationJob(props);
  }
  // #endregion

  // #region Properties
  /**
   * Method id
   * @method id
   *
   * @description
   * Returns the identifier used to persist this outbox job.
   * @returns {string} Job identifier.
   */
  public get id(): string {
    return this.props.id;
  }

  /**
   * Method messageId
   * @method messageId
   *
   * @description
   * Returns the identifier of the message this job delivers.
   * @returns {string} Contact message identifier.
   */
  public get messageId(): string {
    return this.props.messageId;
  }

  /**
   * Method status
   * @method status
   *
   * @description
   * Returns the persisted delivery state.
   * @returns {NotificationJobStatus} Current job state.
   */
  public get status(): NotificationJobStatus {
    return this.props.status;
  }

  /**
   * Method failure
   * @method failure
   *
   * @description
   * Reads the recorded failure back; a text written before failures had a code counts as `unreachable`.
   * @returns {DeliveryFailure | null} Last failure, or `null` when there is none.
   */
  public get failure(): DeliveryFailure | null {
    const { lastError } = this.props;
    if (lastError === null) {
      return null;
    }
    return (
      DELIVERY_FAILURES.find((failure): boolean => lastError.startsWith(`${failure}:`)) ??
      'unreachable'
    );
  }
  // #endregion

  // #region Methods
  /**
   * Method succeeded
   * @method succeeded
   *
   * @description
   * Returns a sent job snapshot, increments the attempt count and clears the previous failure. The mail is
   * dropped: it repeats personal data that the message and the reply already hold.
   * @param {Date} now - Instant at which delivery completed.
   * @param {string | null} providerId - Identifier given by the mail provider, when it gives one.
   * @returns {NotificationJob} Updated sent job.
   */
  public succeeded(now: Date, providerId: string | null): NotificationJob {
    return new NotificationJob({
      ...this.props,
      status: 'sent',
      attempts: this.props.attempts + 1,
      lastError: null,
      sentAt: now,
      mail: null,
      providerId,
    });
  }

  /**
   * Method failed
   * @method failed
   *
   * @description
   * Records a failed attempt, truncates its diagnostic to 500 characters and schedules a retry unless the limit is reached.
   * @param {string} reason - Failure diagnostic to persist.
   * @param {Date} now - Instant at which the attempt failed.
   * @returns {NotificationJob} Updated pending or terminal failed job.
   */
  public failed(reason: string, now: Date): NotificationJob {
    const attempts: number = this.props.attempts + 1;
    return new NotificationJob({
      ...this.props,
      attempts,
      status: attempts >= MAX_ATTEMPTS ? 'failed' : 'pending',
      nextAttemptAt: new Date(now.getTime() + retryDelay(attempts)),
      lastError: reason.slice(0, 500),
    });
  }

  /**
   * Method rejected
   * @method rejected
   *
   * @description
   * Records a failure that another attempt cannot fix; only the owner can queue the job again.
   * @param {string} reason - Failure to persist.
   * @returns {NotificationJob} Failed job.
   */
  public rejected(reason: string): NotificationJob {
    return new NotificationJob({
      ...this.props,
      attempts: this.props.attempts + 1,
      status: 'failed',
      lastError: reason.slice(0, 500),
    });
  }

  /**
   * Method postponed
   * @method postponed
   *
   * @description
   * Waits for an instant given by the transport (a daily quota) without using one of the attempts.
   * @param {string} reason - Failure to persist.
   * @param {Date} until - Earliest instant of the next attempt.
   * @returns {NotificationJob} Pending job due at that instant.
   */
  public postponed(reason: string, until: Date): NotificationJob {
    return new NotificationJob({
      ...this.props,
      nextAttemptAt: until,
      lastError: reason.slice(0, 500),
    });
  }

  /**
   * Method requeued
   * @method requeued
   *
   * @description
   * Puts a failed job back in the outbox with all its attempts and the same key and mail.
   * @param {Date} now - New due instant.
   * @returns {NotificationJob} Pending job.
   * @throws {DomainError} When the job has not failed.
   */
  public requeued(now: Date): NotificationJob {
    if (this.props.status !== 'failed') {
      throw new DomainError('contact.not-failed', 'Only a failed mail can be sent again.');
    }
    return new NotificationJob({
      ...this.props,
      status: 'pending',
      attempts: 0,
      nextAttemptAt: now,
      lastError: null,
    });
  }

  /**
   * Method snapshot
   * @method snapshot
   *
   * @description
   * Returns a shallow copy of all fields required to persist the job.
   * @returns {NotificationJobProps} Persistable outbox state.
   */
  public snapshot(): NotificationJobProps {
    return { ...this.props };
  }
  // #endregion
}

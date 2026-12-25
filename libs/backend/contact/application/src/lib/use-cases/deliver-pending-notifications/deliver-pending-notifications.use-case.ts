import type { NotificationJob } from '@vfortin/contact-domain';
import { MailDeliveryError } from '@internal/contact-application/lib/errors/application-error';
import { NOTIFICATION_TEMPLATE } from '@internal/contact-application/lib/mail/built-in-templates';
import { composeNotification } from '@internal/contact-application/lib/mail/mail-composer';
import type { MailSettings } from '@internal/contact-application/lib/mail/mail-settings';
import type {
  Clock,
  ClaimedNotification,
  MailReceipt,
  MailSender,
  NotificationJobRepository,
} from '@internal/contact-application/lib/ports/contact/contact.ports';

/**
 * Constant DELIVERY_BATCH
 * @readonly
 *
 * @description
 * Maximum number of due notifications claimed by one worker run.
 *
 * @type {number}
 */
export const DELIVERY_BATCH: number = 10;

/**
 * Constant DELIVERY_LEASE_MS
 * @readonly
 *
 * @description
 * Lease duration after which unrecorded notification claims can be reclaimed, in milliseconds.
 *
 * @type {number}
 */
export const DELIVERY_LEASE_MS: number = 5 * 60 * 1000;

/**
 * Constant DELIVERY_START_WINDOW_MS
 * @readonly
 *
 * @description
 * Time after the claim during which a send can start. The lease covers the whole batch, so a send started
 * later could outlive it and be repeated by another worker.
 *
 * @type {number}
 */
export const DELIVERY_START_WINDOW_MS: number = 4 * 60 * 1000;

/**
 * Interface DeliveryReport
 * @interface DeliveryReport
 *
 * @description
 * Counts delivery outcomes observed by one notification worker run.
 */
export interface DeliveryReport {
  // #region Properties
  /**
   * Property sent
   * @readonly
   *
   * @description
   * Number of notifications delivered during this run, whether or not the outcome was recorded.
   *
   * @type {number}
   */
  readonly sent: number;

  /**
   * Property failed
   * @readonly
   *
   * @description
   * Number of sends that failed during this run, whether or not the outcome was recorded.
   *
   * @type {number}
   */
  readonly failed: number;

  /**
   * Property lost
   * @readonly
   *
   * @description
   * Number of claimed jobs this worker could not update because its claim token was no longer current.
   *
   * @type {number}
   */
  readonly lost: number;

  /**
   * Property deferred
   * @readonly
   *
   * @description
   * Number of claimed jobs released without being sent, because the lease was about to end.
   *
   * @type {number}
   */
  readonly deferred: number;
  // #endregion
}

/**
 * Class DeliverPendingNotifications
 * @class DeliverPendingNotifications
 *
 * @description
 * Sends the due mails of the outbox independently and records outcomes under each claim lease.
 * Delivery is at least once: a sent message may be retried if a worker stops before recording the result.
 */
export class DeliverPendingNotifications {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Stores the outbox repository, mail adapter and clock used by worker runs.
   * @param {NotificationJobRepository} jobs - Repository that claims and records outbox jobs.
   * @param {MailSender} mailer - Active transport.
   * @param {Clock} clock - Source of claim and delivery timestamps.
   * @param {MailSettings} settings - Addresses, for the notifications queued before mails were stored.
   */
  public constructor(
    private readonly jobs: NotificationJobRepository,
    private readonly mailer: MailSender,
    private readonly clock: Clock,
    private readonly settings: MailSettings,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method execute
   * @method execute
   *
   * @description
   * Claims a bounded batch, sends each mail while the lease has room for it, and records every outcome.
   * @returns {Promise<DeliveryReport>} Counts of the outcomes.
   */
  public async execute(): Promise<DeliveryReport> {
    const now: Date = this.clock.now();
    const claimed: ClaimedNotification[] = await this.jobs.claimDue(
      now,
      DELIVERY_BATCH,
      new Date(now.getTime() + DELIVERY_LEASE_MS),
    );
    let sent: number = 0;
    let failed: number = 0;
    let lost: number = 0;
    let deferred: number = 0;
    for (const claim of claimed) {
      let outcome: NotificationJob;
      if (this.clock.now().getTime() - now.getTime() >= DELIVERY_START_WINDOW_MS) {
        outcome = claim.job;
        deferred++;
      } else {
        try {
          const { providerId }: MailReceipt = await this.send(claim);
          outcome = claim.job.succeeded(this.clock.now(), providerId);
          sent++;
        } catch (error: unknown) {
          outcome = this.failure(claim.job, error);
          failed++;
        }
      }

      // Lease lost: the worker that claimed it since records its own outcome.
      if (!(await this.jobs.save(outcome, claim.lease))) {
        lost++;
      }
    }
    return { sent, failed, lost, deferred };
  }

  /**
   * Method send
   * @method send
   *
   * @description
   * Hands the stored mail to the transport under the key of its job.
   * @param {ClaimedNotification} claim - Claimed job and its message.
   * @returns {Promise<MailReceipt>} Answer of the transport.
   * @throws {MailDeliveryError} When the transport refuses, or an acknowledgement or a reply has no stored mail.
   */
  private async send({ job, message }: ClaimedNotification): Promise<MailReceipt> {
    const { kind, mail } = job.snapshot();
    if (mail === null && kind !== 'notification') {
      throw new MailDeliveryError('rejected', 'missing-mail', false);
    }
    return this.mailer.send({
      key: job.id,
      ...(mail ?? composeNotification(message, NOTIFICATION_TEMPLATE, this.settings)),
    });
  }

  /**
   * Method failure
   * @method failure
   *
   * @description
   * Decides what follows a failed send. Only the code of a transport error is kept: any other text could hold an address.
   * @param {NotificationJob} job - Job that was not delivered.
   * @param {unknown} error - Rejection of the transport.
   * @returns {NotificationJob} Job waiting, due again later or failed.
   */
  private failure(job: NotificationJob, error: unknown): NotificationJob {
    if (!(error instanceof MailDeliveryError)) {
      return job.failed('unreachable:unexpected', this.clock.now());
    }
    if (error.notBefore !== null) {
      return job.postponed(error.message, error.notBefore);
    }
    return error.retryable
      ? job.failed(error.message, this.clock.now())
      : job.rejected(error.message);
  }
  // #endregion
}

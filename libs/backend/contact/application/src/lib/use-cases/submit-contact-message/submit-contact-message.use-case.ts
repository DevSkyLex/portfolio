import {
  ContactMessage,
  type ContactLocale,
  type ContactMessageProps,
  type ContactSubject,
  type MailTemplate,
  NotificationJob,
} from '@vfortin/contact-domain';
import { RateLimitedError } from '@internal/contact-application/lib/errors/application-error';
import {
  ACKNOWLEDGEMENT_TEMPLATE_ID,
  findTemplate,
  NOTIFICATION_TEMPLATE,
  NOTIFICATION_TEMPLATE_ID,
} from '@internal/contact-application/lib/mail/built-in-templates';
import {
  composeAcknowledgement,
  composeNotification,
} from '@internal/contact-application/lib/mail/mail-composer';
import type { MailSettings } from '@internal/contact-application/lib/mail/mail-settings';
import type {
  Clock,
  ContactUnitOfWork,
  IdGenerator,
  MailTemplateRepository,
  RateLimit,
  RateLimiter,
} from '@internal/contact-application/lib/ports/contact/contact.ports';

/**
 * Interface SubmitContactMessageCommand
 * @interface SubmitContactMessageCommand
 *
 * @description
 * Contact form fields and privacy-preserving origin fingerprint needed to accept a submission.
 */
export interface SubmitContactMessageCommand {
  // #region Properties
  /**
   * Property name
   * @readonly
   *
   * @description
   * Sender display name validated and trimmed by the domain model.
   *
   * @type {string}
   */
  readonly name: string;

  /**
   * Property company
   * @readonly
   *
   * @description
   * Optional company value; `null` represents an omitted company.
   *
   * @type {string | null}
   */
  readonly company: string | null;

  /**
   * Property email
   * @readonly
   *
   * @description
   * Sender e-mail address used for replies.
   *
   * @type {string}
   */
  readonly email: string;

  /**
   * Property subject
   * @readonly
   *
   * @description
   * Contact category selected by the sender.
   *
   * @type {ContactSubject}
   */
  readonly subject: ContactSubject;

  /**
   * Property body
   * @readonly
   *
   * @description
   * Text of the sender's message.
   *
   * @type {string}
   */
  readonly body: string;

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Language of the contact page used for the submission.
   *
   * @type {ContactLocale}
   */
  readonly locale: ContactLocale;

  /**
   * Property clientKey
   * @readonly
   *
   * @description
   * HMAC fingerprint of the request origin used for rate limiting; the clear IP is never passed to this use case.
   *
   * @type {string}
   */
  readonly clientKey: string;

  /**
   * Property addressKey
   * @readonly
   *
   * @description
   * HMAC fingerprint of the address, which limits the acknowledgements it can receive without storing it again.
   *
   * @type {string}
   */
  readonly addressKey: string;
  // #endregion
}

/**
 * Constant SUBMIT_RATE_LIMIT
 * @readonly
 *
 * @description
 * Allows five contact submissions per HMAC-fingerprinted origin in a one-hour window (D15).
 *
 * @type {RateLimit}
 */
export const SUBMIT_RATE_LIMIT: RateLimit = { limit: 5, windowMs: 60 * 60 * 1000 };

/**
 * Constant DAY_MS
 * @readonly
 *
 * @description
 * Milliseconds in a day.
 *
 * @type {number}
 */
const DAY_MS: number = 24 * 60 * 60 * 1000;

/**
 * Constant ACKNOWLEDGEMENT_ADDRESS_LIMIT
 * @readonly
 *
 * @description
 * One acknowledgement per address and per day: the form cannot be used to flood somebody else's mailbox.
 *
 * @type {RateLimit}
 */
export const ACKNOWLEDGEMENT_ADDRESS_LIMIT: RateLimit = { limit: 1, windowMs: DAY_MS };

/**
 * Constant ACKNOWLEDGEMENT_DAILY_LIMIT
 * @readonly
 *
 * @description
 * Acknowledgements per day for the whole site, which protects the quota and the reputation of the domain.
 *
 * @type {RateLimit}
 */
export const ACKNOWLEDGEMENT_DAILY_LIMIT: RateLimit = { limit: 20, windowMs: DAY_MS };

/**
 * Class SubmitContactMessage
 * @class SubmitContactMessage
 *
 * @description
 * Enforces the contact rate limit and atomically stores the message with its notification and, when the owner
 * enabled it, its acknowledgement (D3, D15, D63).
 */
export class SubmitContactMessage {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Stores the ports and the addresses of the mails used for acceptance.
   * @param {ContactUnitOfWork} unitOfWork - Transaction boundary for message and notification persistence.
   * @param {MailTemplateRepository} templates - Stored texts of the mails.
   * @param {RateLimiter} rateLimiter - Shared origin rate-limit store.
   * @param {Clock} clock - Source of the acceptance instant.
   * @param {IdGenerator} ids - Source of message and outbox identifiers.
   * @param {MailSettings} settings - Addresses of the mails.
   */
  public constructor(
    private readonly unitOfWork: ContactUnitOfWork,
    private readonly templates: MailTemplateRepository,
    private readonly rateLimiter: RateLimiter,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly settings: MailSettings,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method execute
   * @method execute
   *
   * @description
   * Checks the origin allowance, validates the submission through the domain model and writes the message and its mails in one transaction.
   * A denied request raises `RateLimitedError`; persistence failures reject the promise.
   * @param {SubmitContactMessageCommand} command - Sender fields and origin fingerprint.
   * @returns {Promise<{ id: string }>} Identifier of the accepted contact message.
   */
  public async execute(command: SubmitContactMessageCommand): Promise<{ id: string }> {
    const now: Date = this.clock.now();
    const allowed: boolean = await this.rateLimiter.consume(
      `contact:${command.clientKey}`,
      SUBMIT_RATE_LIMIT,
      now,
    );
    if (!allowed) {
      throw new RateLimitedError();
    }
    const message: ContactMessage = ContactMessage.receive({
      ...command,
      id: this.ids.next(),
      receivedAt: now,
    });
    const mails: readonly NotificationJob[] = await this.mails(message, command.addressKey, now);
    await this.unitOfWork.run(async ({ messages, jobs }): Promise<void> => {
      await messages.add(message);
      for (const job of mails) {
        await jobs.add(job);
      }
    });
    return { id: message.id };
  }

  /**
   * Method mails
   * @method mails
   *
   * @description
   * Writes the mails of a new message. It runs before the transaction, which must not wait for another connection.
   * @param {ContactMessage} message - Accepted message.
   * @param {string} addressKey - Fingerprint of its address.
   * @param {Date} now - Instant of the acceptance.
   * @returns {Promise<NotificationJob[]>} Notification, then the acknowledgement when it is enabled and allowed.
   */
  private async mails(
    message: ContactMessage,
    addressKey: string,
    now: Date,
  ): Promise<NotificationJob[]> {
    const stored: MailTemplate[] = await this.templates.list();
    const props: ContactMessageProps = message.snapshot();
    const notification: MailTemplate =
      stored.find((template): boolean => template.id === NOTIFICATION_TEMPLATE_ID) ??
      NOTIFICATION_TEMPLATE;
    const jobs: NotificationJob[] = [
      NotificationJob.enqueue(
        {
          id: this.ids.next(),
          messageId: message.id,
          kind: 'notification',
          mail: composeNotification(props, notification, this.settings),
        },
        now,
      ),
    ];
    const acknowledgement: MailTemplate | null = findTemplate(stored, ACKNOWLEDGEMENT_TEMPLATE_ID);
    if (
      acknowledgement?.snapshot().enabled &&
      (await this.rateLimiter.consume(
        `contact-ack:${addressKey}`,
        ACKNOWLEDGEMENT_ADDRESS_LIMIT,
        now,
      )) &&
      (await this.rateLimiter.consume('contact-ack', ACKNOWLEDGEMENT_DAILY_LIMIT, now))
    ) {
      jobs.push(
        NotificationJob.enqueue(
          {
            id: this.ids.next(),
            messageId: message.id,
            kind: 'acknowledgement',
            mail: composeAcknowledgement(props, acknowledgement, this.settings),
          },
          now,
        ),
      );
    }
    return jobs;
  }
  // #endregion
}

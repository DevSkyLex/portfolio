import { type ContactMessage, ContactReply, NotificationJob } from '@vfortin/contact-domain';
import {
  NotFoundError,
  RateLimitedError,
} from '@internal/contact-application/lib/errors/application-error';
import { composeReply } from '@internal/contact-application/lib/mail/mail-composer';
import type { MailSettings } from '@internal/contact-application/lib/mail/mail-settings';
import type {
  Clock,
  ContactUnitOfWork,
  IdGenerator,
  RateLimit,
  RateLimiter,
  StoredReply,
} from '@internal/contact-application/lib/ports/contact/contact.ports';

/**
 * Constant REPLY_RATE_LIMIT
 * @readonly
 *
 * @description
 * Replies accepted per hour, all messages together: a stolen session cannot turn the site into a mailer.
 *
 * @type {RateLimit}
 */
export const REPLY_RATE_LIMIT: RateLimit = { limit: 30, windowMs: 60 * 60 * 1000 };

/**
 * Interface ReplyToContactMessageCommand
 * @interface ReplyToContactMessageCommand
 *
 * @description
 * Reply typed by the owner. It names no recipient: the stored address of the message is the only one.
 */
export interface ReplyToContactMessageCommand {
  // #region Properties
  /**
   * Property messageId
   * @readonly
   *
   * @description
   * Message to answer.
   *
   * @type {string}
   */
  readonly messageId: string;

  /**
   * Property expectedVersion
   * @readonly
   *
   * @description
   * Version of the message the owner was reading.
   *
   * @type {number}
   */
  readonly expectedVersion: number;

  /**
   * Property subject
   * @readonly
   *
   * @description
   * Subject of the reply.
   *
   * @type {string}
   */
  readonly subject: string;

  /**
   * Property body
   * @readonly
   *
   * @description
   * Plain text of the reply.
   *
   * @type {string}
   */
  readonly body: string;
  // #endregion
}

/**
 * Class ReplyToContactMessage
 * @class ReplyToContactMessage
 *
 * @description
 * Queues a reply: the reply, its mail and the answered message are written together or not at all.
 */
export class ReplyToContactMessage {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Stores the ports and the addresses of the mails.
   * @param {ContactUnitOfWork} unitOfWork - Transaction boundary.
   * @param {RateLimiter} rateLimiter - Shared counters.
   * @param {Clock} clock - Instant of the reply.
   * @param {IdGenerator} ids - Identifiers of the reply and of its job.
   * @param {MailSettings} settings - Addresses of the mails.
   */
  public constructor(
    private readonly unitOfWork: ContactUnitOfWork,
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
   * Checks the reply, then stores and queues it.
   * @param {ReplyToContactMessageCommand} command - Reply typed by the owner.
   * @returns {Promise<{ stored: StoredReply; message: ContactMessage; version: number }>} Queued reply and answered message.
   * @throws {RateLimitedError} When the hourly limit is reached.
   * @throws {NotFoundError} When the message does not exist.
   * @throws {VersionMismatchError} When the message changed since it was read.
   * @throws {InvalidMailError} When the text is empty or too long.
   */
  public async execute(
    command: ReplyToContactMessageCommand,
  ): Promise<{ stored: StoredReply; message: ContactMessage; version: number }> {
    const now: Date = this.clock.now();
    const reply: ContactReply = ContactReply.compose({
      id: this.ids.next(),
      messageId: command.messageId,
      subject: command.subject,
      body: command.body,
      createdAt: now,
    });
    if (!(await this.rateLimiter.consume('contact-reply', REPLY_RATE_LIMIT, now))) {
      throw new RateLimitedError();
    }
    return this.unitOfWork.run(
      async ({
        messages,
        replies,
        jobs,
      }): Promise<{ stored: StoredReply; message: ContactMessage; version: number }> => {
        const current: ContactMessage | null = await messages.get(command.messageId);
        if (current === null) {
          throw new NotFoundError();
        }
        const message: ContactMessage = current.answer(now);
        const version: number = await messages.save(message, command.expectedVersion);
        const job: NotificationJob = NotificationJob.enqueue(
          {
            id: this.ids.next(),
            messageId: message.id,
            kind: 'reply',
            replyId: reply.id,
            mail: composeReply(
              message.snapshot(),
              reply.snapshot(),
              await jobs.thread(message.id),
              this.settings,
            ),
          },
          now,
        );
        await replies.add(reply);
        await jobs.add(job);
        return { stored: { reply, job }, message, version };
      },
    );
  }
  // #endregion
}

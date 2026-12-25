import { DomainError, type NotificationJob } from '@vfortin/contact-domain';
import { NotFoundError } from '@internal/contact-application/lib/errors/application-error';
import type {
  Clock,
  ContactReplyRepository,
  NotificationJobRepository,
  StoredReply,
} from '@internal/contact-application/lib/ports/contact/contact.ports';

/**
 * Class RetryContactReply
 * @class RetryContactReply
 *
 * @description
 * Queues a failed reply again with the same key and the same mail, so that the transport can recognize it.
 */
export class RetryContactReply {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Stores the ports.
   * @param {ContactReplyRepository} replies - Reply lookup.
   * @param {NotificationJobRepository} jobs - Outbox.
   * @param {Clock} clock - New due instant.
   */
  public constructor(
    private readonly replies: ContactReplyRepository,
    private readonly jobs: NotificationJobRepository,
    private readonly clock: Clock,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method execute
   * @method execute
   *
   * @description
   * Puts the job of the reply back in the outbox.
   * @param {string} messageId - Answered message.
   * @param {string} replyId - Reply to send again.
   * @returns {Promise<StoredReply>} Queued reply.
   * @throws {NotFoundError} When the message has no such reply.
   * @throws {DomainError} When the reply has not failed, or another request queued it first.
   */
  public async execute(messageId: string, replyId: string): Promise<StoredReply> {
    const stored: StoredReply | undefined = (await this.replies.list(messageId)).find(
      ({ reply }): boolean => reply.id === replyId,
    );
    if (stored === undefined) {
      throw new NotFoundError('Reply not found.');
    }
    const job: NotificationJob = stored.job.requeued(this.clock.now());
    if (!(await this.jobs.requeue(job))) {
      throw new DomainError('contact.not-failed', 'Only a failed mail can be sent again.');
    }
    return { reply: stored.reply, job };
  }
  // #endregion
}

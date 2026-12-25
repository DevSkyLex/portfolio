import type { ContactMessage } from '@vfortin/contact-domain';
import { NotFoundError } from '@internal/contact-application/lib/errors/application-error';
import {
  type ReplyValues,
  replyValues,
} from '@internal/contact-application/lib/mail/mail-composer';
import type {
  ContactMessageRepository,
  ContactReplyRepository,
  StoredReply,
} from '@internal/contact-application/lib/ports/contact/contact.ports';

/**
 * Class ListContactReplies
 * @class ListContactReplies
 *
 * @description
 * Reads the replies of a message, with the values that fill a reply template for it.
 */
export class ListContactReplies {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Stores the repositories.
   * @param {ContactMessageRepository} messages - Message lookup.
   * @param {ContactReplyRepository} replies - Reply lookup.
   */
  public constructor(
    private readonly messages: ContactMessageRepository,
    private readonly replies: ContactReplyRepository,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method execute
   * @method execute
   *
   * @description
   * Lists the replies, oldest first.
   * @param {string} messageId - Message whose replies are read.
   * @returns {Promise<{ replies: StoredReply[]; variables: ReplyValues }>} Replies and template values, in the language of the message.
   * @throws {NotFoundError} When the message does not exist.
   */
  public async execute(
    messageId: string,
  ): Promise<{ replies: StoredReply[]; variables: ReplyValues }> {
    const message: ContactMessage | null = await this.messages.get(messageId);
    if (message === null) {
      throw new NotFoundError();
    }
    return {
      replies: await this.replies.list(messageId),
      variables: replyValues(message.snapshot()),
    };
  }
  // #endregion
}

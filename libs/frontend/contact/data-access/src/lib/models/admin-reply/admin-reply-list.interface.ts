import type { AdminReply } from '@internal/contact-web-data-access/lib/models/admin-reply/admin-reply.interface';
import type { ReplyVariables } from '@internal/contact-web-data-access/lib/models/admin-reply/reply-variables.interface';

/**
 * Interface AdminReplyList
 * @interface AdminReplyList
 *
 * @description
 * Replies of a message with the values of the template variables.
 */
export interface AdminReplyList {
  // #region Properties
  /**
   * Property replies
   * @readonly
   *
   * @description
   * Replies, oldest first.
   *
   * @type {readonly AdminReply[]}
   */
  readonly replies: readonly AdminReply[];

  /**
   * Property variables
   * @readonly
   *
   * @description
   * Values for this message.
   *
   * @type {ReplyVariables}
   */
  readonly variables: ReplyVariables;
  // #endregion
}

import type { AdminMessage } from '@internal/contact-web-data-access/lib/models/admin-message/admin-message.type';
import type { AdminReply } from '@internal/contact-web-data-access/lib/models/admin-reply/admin-reply.interface';

/**
 * Interface AcceptedReply
 * @interface AcceptedReply
 *
 * @description
 * Queued reply and the answered message, whose version has changed.
 */
export interface AcceptedReply {
  // #region Properties
  /**
   * Property reply
   * @readonly
   *
   * @description
   * Queued reply.
   *
   * @type {AdminReply}
   */
  readonly reply: AdminReply;

  /**
   * Property message
   * @readonly
   *
   * @description
   * Message as the server now holds it.
   *
   * @type {AdminMessage}
   */
  readonly message: AdminMessage;
  // #endregion
}

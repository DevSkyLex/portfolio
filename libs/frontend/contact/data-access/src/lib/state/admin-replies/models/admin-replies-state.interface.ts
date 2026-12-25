import type { CallState } from '@vfortin/web-http';
import type { AdminReply } from '@internal/contact-web-data-access/lib/models/admin-reply/admin-reply.interface';
import type { ReplyVariables } from '@internal/contact-web-data-access/lib/models/admin-reply/reply-variables.interface';

/**
 * Interface AdminRepliesState
 * @interface AdminRepliesState
 *
 * @description
 * Replies of the open message and the calls about them.
 */
export interface AdminRepliesState {
  // #region Properties
  /**
   * Property messageId
   * @readonly
   *
   * @description
   * Open message, or `null` when none is.
   *
   * @type {string | null}
   */
  readonly messageId: string | null;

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
   * Values of the template variables, `null` until the list answers.
   *
   * @type {ReplyVariables | null}
   */
  readonly variables: ReplyVariables | null;

  /**
   * Property loadCallState
   * @readonly
   *
   * @description
   * Reading of the list; a background refresh leaves it unchanged.
   *
   * @type {CallState}
   */
  readonly loadCallState: CallState;

  /**
   * Property sendCallState
   * @readonly
   *
   * @description
   * Latest reply.
   *
   * @type {CallState}
   */
  readonly sendCallState: CallState;

  /**
   * Property retryCallState
   * @readonly
   *
   * @description
   * Latest second delivery.
   *
   * @type {CallState}
   */
  readonly retryCallState: CallState;
  // #endregion
}

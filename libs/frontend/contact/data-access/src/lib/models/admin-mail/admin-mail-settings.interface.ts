/**
 * Interface AdminMailSettings
 * @interface AdminMailSettings
 *
 * @description
 * How the mails leave, set by the deployment and read-only here.
 */
export interface AdminMailSettings {
  // #region Properties
  /**
   * Property transport
   * @readonly
   *
   * @description
   * Active transport.
   *
   * @type {'smtp' | 'resend'}
   */
  readonly transport: 'smtp' | 'resend';

  /**
   * Property from
   * @readonly
   *
   * @description
   * Sender.
   *
   * @type {string}
   */
  readonly from: string;

  /**
   * Property replyTo
   * @readonly
   *
   * @description
   * Mailbox that receives the answers to the replies.
   *
   * @type {string}
   */
  readonly replyTo: string;

  /**
   * Property notifyTo
   * @readonly
   *
   * @description
   * Mailbox that receives the notifications and the tests.
   *
   * @type {string}
   */
  readonly notifyTo: string;

  /**
   * Property acknowledgement
   * @readonly
   *
   * @description
   * Whether a visitor receives an automatic acknowledgement.
   *
   * @type {boolean}
   */
  readonly acknowledgement: boolean;
  // #endregion
}

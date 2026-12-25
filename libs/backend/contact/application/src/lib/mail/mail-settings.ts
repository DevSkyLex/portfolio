/**
 * Type MailTransport
 * @type MailTransport
 *
 * @description
 * Way the mails leave the service, chosen by its configuration.
 *
 * @type {'smtp' | 'resend'}
 */
export type MailTransport = 'smtp' | 'resend';

/**
 * Constant SITE_NAME
 * @readonly
 *
 * @description
 * Name of the owner, shown at the top of every mail and used as the sender of the replies.
 *
 * @type {string}
 */
export const SITE_NAME: string = 'Valentin Fortin';

/**
 * Interface MailSettings
 * @interface MailSettings
 *
 * @description
 * Addresses and transport of the mails, read-only in the administration. It never holds a credential.
 */
export interface MailSettings {
  // #region Properties
  /**
   * Property transport
   * @readonly
   *
   * @description
   * Active transport.
   *
   * @type {MailTransport}
   */
  readonly transport: MailTransport;

  /**
   * Property from
   * @readonly
   *
   * @description
   * Sender of every mail, as configured.
   *
   * @type {string}
   */
  readonly from: string;

  /**
   * Property replyTo
   * @readonly
   *
   * @description
   * Mailbox of the owner that receives the answers to the replies.
   *
   * @type {string}
   */
  readonly replyTo: string;

  /**
   * Property notifyTo
   * @readonly
   *
   * @description
   * Mailbox of the owner that receives the notifications and the test mails.
   *
   * @type {string}
   */
  readonly notifyTo: string;

  /**
   * Property siteUrl
   * @readonly
   *
   * @description
   * Public origin of the site, without a trailing slash.
   *
   * @type {string}
   */
  readonly siteUrl: string;
  // #endregion
}

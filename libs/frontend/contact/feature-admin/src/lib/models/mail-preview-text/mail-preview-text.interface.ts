import type { ContentLocale } from '@vfortin/ui';

/**
 * Interface MailPreviewText
 * @interface MailPreviewText
 *
 * @description
 * Text on screen in the template form, in the language it shows.
 */
export interface MailPreviewText {
  // #region Properties
  /**
   * Property locale
   * @readonly
   *
   * @description
   * Language on screen.
   *
   * @type {ContentLocale}
   */
  readonly locale: ContentLocale;

  /**
   * Property subject
   * @readonly
   *
   * @description
   * Subject, with its variables.
   *
   * @type {string}
   */
  readonly subject: string;

  /**
   * Property body
   * @readonly
   *
   * @description
   * Message, with its variables.
   *
   * @type {string}
   */
  readonly body: string;

  /**
   * Property valid
   * @readonly
   *
   * @description
   * Whether the service can lay it out and send it: both texts written, within their bounds, with known
   * variables.
   *
   * @type {boolean}
   */
  readonly valid: boolean;
  // #endregion
}

/**
 * Interface MailText
 * @interface MailText
 *
 * @description
 * Template text per language.
 */
export interface MailText {
  // #region Properties
  /**
   * Property fr
   *
   * @description
   * French text.
   *
   * @type {string}
   */
  fr: string;

  /**
   * Property en
   *
   * @description
   * English text; `null` only for the notification, which the owner reads in French.
   *
   * @type {string | null}
   */
  en: string | null;
  // #endregion
}

/**
 * Interface ReplyFormValues
 * @interface ReplyFormValues
 *
 * @description
 * Text of a reply being written.
 */
export interface ReplyFormValues {
  // #region Properties
  /**
   * Property template
   *
   * @description
   * Template that the text started from, shown in the choice of templates; `null` for none.
   *
   * @type {string | null}
   */
  template: string | null;

  /**
   * Property subject
   *
   * @description
   * Subject of the mail.
   *
   * @type {string}
   */
  subject: string;

  /**
   * Property body
   *
   * @description
   * Text of the mail, without formatting.
   *
   * @type {string}
   */
  body: string;
  // #endregion
}

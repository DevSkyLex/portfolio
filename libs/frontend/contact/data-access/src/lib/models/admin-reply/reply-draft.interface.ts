/**
 * Interface ReplyDraft
 * @interface ReplyDraft
 *
 * @description
 * Reply as the form edits it. The recipient is the stored address of the message.
 */
export interface ReplyDraft {
  // #region Properties
  /**
   * Property subject
   *
   * @description
   * Subject.
   *
   * @type {string}
   */
  subject: string;

  /**
   * Property body
   *
   * @description
   * Plain text.
   *
   * @type {string}
   */
  body: string;
  // #endregion
}

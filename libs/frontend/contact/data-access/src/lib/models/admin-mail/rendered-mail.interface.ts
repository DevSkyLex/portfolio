/**
 * Interface RenderedMail
 * @interface RenderedMail
 *
 * @description
 * Mail rendered by the server with fictional values.
 */
export interface RenderedMail {
  // #region Properties
  /**
   * Property subject
   * @readonly
   *
   * @description
   * Subject.
   *
   * @type {string}
   */
  readonly subject: string;

  /**
   * Property html
   * @readonly
   *
   * @description
   * Complete untrusted document: show it only in a sandboxed frame.
   *
   * @type {string}
   */
  readonly html: string;

  /**
   * Property text
   * @readonly
   *
   * @description
   * Plain-text alternative.
   *
   * @type {string}
   */
  readonly text: string;
  // #endregion
}

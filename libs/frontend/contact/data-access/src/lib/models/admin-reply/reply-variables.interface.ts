/**
 * Interface ReplyVariables
 * @interface ReplyVariables
 *
 * @description
 * Values that fill a reply template for one message; an absent company is empty.
 */
export interface ReplyVariables {
  // #region Properties
  /**
   * Property name
   * @readonly
   *
   * @description
   * Name of the visitor.
   *
   * @type {string}
   */
  readonly name: string;

  /**
   * Property company
   * @readonly
   *
   * @description
   * Company, or an empty text.
   *
   * @type {string}
   */
  readonly company: string;

  /**
   * Property subject
   * @readonly
   *
   * @description
   * Subject in the language of the message.
   *
   * @type {string}
   */
  readonly subject: string;

  /**
   * Property date
   * @readonly
   *
   * @description
   * Date of the message in its language.
   *
   * @type {string}
   */
  readonly date: string;
  // #endregion
}

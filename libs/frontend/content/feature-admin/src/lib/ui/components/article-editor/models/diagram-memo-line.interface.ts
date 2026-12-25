/**
 * Interface DiagramMemoLine
 * @interface DiagramMemoLine
 *
 * @description
 * One line of the reminder of a syntax: what to write and what it does.
 */
export interface DiagramMemoLine {
  // #region Properties
  /**
   * Property code
   * @readonly
   *
   * @description
   * Piece of source, the same in every language of the administration.
   *
   * @type {string}
   */
  readonly code: string;

  /**
   * Property text
   * @readonly
   *
   * @description
   * What it draws.
   *
   * @type {string}
   */
  readonly text: string;
  // #endregion
}

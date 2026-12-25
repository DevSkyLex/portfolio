/**
 * Interface SourceEdit
 * @interface SourceEdit
 *
 * @description
 * Change of a source text, in offsets of the text before it, and the selection it leaves in the new text.
 */
export interface SourceEdit {
  // #region Properties
  /**
   * Property from
   * @readonly
   *
   * @type {number}
   */
  readonly from: number;

  /**
   * Property to
   * @readonly
   *
   * @type {number}
   */
  readonly to: number;

  /**
   * Property text
   * @readonly
   *
   * @description
   * Text written in place of the range.
   *
   * @type {string}
   */
  readonly text: string;

  /**
   * Property select
   * @readonly
   *
   * @description
   * Start and end of the selection in the new text: the words that the author most likely changes.
   *
   * @type {readonly [number, number]}
   */
  readonly select: readonly [number, number];
  // #endregion
}

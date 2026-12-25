/**
 * Interface DiagramProblem
 * @interface DiagramProblem
 *
 * @description
 * What keeps a source from being drawn, in words.
 */
export interface DiagramProblem {
  // #region Properties
  /**
   * Property line
   * @readonly
   *
   * @description
   * 1-based line of the source, `null` when the renderer does not tell it.
   *
   * @type {number | null}
   */
  readonly line: number | null;

  /**
   * Property text
   * @readonly
   *
   * @description
   * Sentence saying what is wrong and what to do.
   *
   * @type {string}
   */
  readonly text: string;

  /**
   * Property detail
   * @readonly
   *
   * @description
   * Message of Mermaid, technical and in English; `null` for an architecture, whose errors are sentences already.
   *
   * @type {string | null}
   */
  readonly detail: string | null;
  // #endregion
}

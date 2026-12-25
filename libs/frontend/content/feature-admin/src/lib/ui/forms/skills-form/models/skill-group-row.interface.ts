/**
 * Interface SkillGroupRow
 * @interface SkillGroupRow
 *
 * @description
 * What the row of a group shows while it is folded.
 */
export interface SkillGroupRow {
  // #region Properties
  /**
   * Property key
   * @readonly
   *
   * @description
   * Number that follows the group through its moves and its first save, when it has no identifier yet.
   *
   * @type {number}
   */
  readonly key: number;

  /**
   * Property name
   * @readonly
   *
   * @description
   * Its domain in the language of the administration, or what stands for it.
   *
   * @type {string}
   */
  readonly name: string;

  /**
   * Property usage
   * @readonly
   *
   * @description
   * Its usage in the language of the administration.
   *
   * @type {string}
   */
  readonly usage: string;

  /**
   * Property techs
   * @readonly
   *
   * @description
   * First technologies, whose logos show.
   *
   * @type {readonly string[]}
   */
  readonly techs: readonly string[];

  /**
   * Property more
   * @readonly
   *
   * @description
   * Number of technologies left out of `techs`.
   *
   * @type {number}
   */
  readonly more: number;

  /**
   * Property techNames
   * @readonly
   *
   * @description
   * Names of all its technologies, for a screen reader.
   *
   * @type {string}
   */
  readonly techNames: string;
  // #endregion
}

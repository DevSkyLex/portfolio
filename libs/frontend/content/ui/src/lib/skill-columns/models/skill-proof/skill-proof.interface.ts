/**
 * Interface SkillProof
 * @interface SkillProof
 *
 * @description
 * Publication that shows a skill at work, linked from its column.
 */
export interface SkillProof {
  // #region Properties
  /**
   * Property title
   * @readonly
   *
   * @description
   * Title of the publication, which names the link.
   *
   * @type {string}
   */
  readonly title: string;

  /**
   * Property link
   * @readonly
   *
   * @description
   * Router commands of the publication.
   *
   * @type {readonly unknown[]}
   */
  readonly link: readonly unknown[];
  // #endregion
}

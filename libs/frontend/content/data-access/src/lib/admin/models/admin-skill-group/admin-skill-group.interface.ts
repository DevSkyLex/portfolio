import type { BilingualText } from '@internal/content-web-data-access/lib/admin/models/bilingual-text/bilingual-text.interface';

/**
 * Interface AdminSkillGroup
 * @interface AdminSkillGroup
 *
 * @description
 * One group of the « Ce que je fais » section as the administration reads it.
 */
export interface AdminSkillGroup {
  // #region Properties
  /**
   * Property id
   * @readonly
   *
   * @description
   * Stable identifier.
   *
   * @type {string}
   */
  readonly id: string;

  /**
   * Property domain
   * @readonly
   *
   * @description
   * Name in both languages.
   *
   * @type {Readonly<BilingualText>}
   */
  readonly domain: Readonly<BilingualText>;

  /**
   * Property usage
   * @readonly
   *
   * @description
   * What the technologies are used for, in both languages.
   *
   * @type {Readonly<BilingualText>}
   */
  readonly usage: Readonly<BilingualText>;

  /**
   * Property techs
   * @readonly
   *
   * @description
   * Technology keys in their order.
   *
   * @type {readonly string[]}
   */
  readonly techs: readonly string[];
  // #endregion
}

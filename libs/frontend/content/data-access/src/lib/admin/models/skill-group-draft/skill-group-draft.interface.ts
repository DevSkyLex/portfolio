import type { BilingualText } from '@internal/content-web-data-access/lib/admin/models/bilingual-text/bilingual-text.interface';

/**
 * Interface SkillGroupDraft
 * @interface SkillGroupDraft
 *
 * @description
 * Form values of one skill group.
 */
export interface SkillGroupDraft {
  // #region Properties
  /**
   * Property id
   *
   * @description
   * Identifier of the stored group, or an empty string for a new one.
   *
   * @type {string}
   */
  id: string;

  /**
   * Property domain
   *
   * @description
   * Name per language.
   *
   * @type {BilingualText}
   */
  domain: BilingualText;

  /**
   * Property usage
   *
   * @description
   * Usage per language.
   *
   * @type {BilingualText}
   */
  usage: BilingualText;

  /**
   * Property techs
   *
   * @description
   * Technology keys in their order.
   *
   * @type {string[]}
   */
  techs: string[];
  // #endregion
}

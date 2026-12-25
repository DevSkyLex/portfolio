import type { SkillGroupDraft } from '@internal/content-web-data-access/lib/admin/models/skill-group-draft/skill-group-draft.interface';

/**
 * Interface SkillsDraft
 * @interface SkillsDraft
 *
 * @description
 * Form values of the whole list of skill groups.
 */
export interface SkillsDraft {
  // #region Properties
  /**
   * Property groups
   *
   * @description
   * Groups in their wanted order.
   *
   * @type {SkillGroupDraft[]}
   */
  groups: SkillGroupDraft[];
  // #endregion
}

import type { AdminSkillGroup } from '@internal/content-web-data-access/lib/admin/models/admin-skill-group/admin-skill-group.interface';

/**
 * Interface AdminSkills
 * @interface AdminSkills
 *
 * @description
 * Skill groups as the administration reads them, with the list version quoted in `If-Match`.
 */
export interface AdminSkills {
  // #region Properties
  /**
   * Property groups
   * @readonly
   *
   * @description
   * Groups in their order; empty when the site draws its columns from the projects.
   *
   * @type {readonly AdminSkillGroup[]}
   */
  readonly groups: readonly AdminSkillGroup[];

  /**
   * Property version
   * @readonly
   *
   * @description
   * List version.
   *
   * @type {number}
   */
  readonly version: number;
  // #endregion
}

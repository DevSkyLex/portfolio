import type { CallState } from '@vfortin/web-http';
import type { AdminSkills } from '@internal/content-web-data-access/lib/admin/models/admin-skills/admin-skills.interface';

/**
 * Interface AdminSkillsState
 * @interface AdminSkillsState
 *
 * @description
 * State of `AdminSkillsStore`.
 */
export interface AdminSkillsState {
  // #region Properties
  /**
   * Property skills
   * @readonly
   *
   * @description
   * Groups last read or written, `null` before the first read.
   *
   * @type {AdminSkills | null}
   */
  readonly skills: AdminSkills | null;

  /**
   * Property loadCallState
   * @readonly
   *
   * @description
   * State of the read.
   *
   * @type {CallState}
   */
  readonly loadCallState: CallState;

  /**
   * Property writeCallState
   * @readonly
   *
   * @description
   * State of the last save.
   *
   * @type {CallState}
   */
  readonly writeCallState: CallState;
  // #endregion
}

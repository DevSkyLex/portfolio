import type { AdminProject } from '@internal/content-web-data-access/lib/admin/models/admin-project/admin-project.type';

/**
 * Interface AdminProjectList
 * @interface AdminProjectList
 *
 * @description
 * Every publication as the API lists them (by position) and the list version.
 */
export interface AdminProjectList {
  // #region Properties
  /**
   * Property version
   * @readonly
   *
   * @description
   * List version, quoted in `If-Match` by a reorder: creations, copies, deletions and moves change it,
   * revisions do not (D62).
   *
   * @type {number}
   */
  readonly version: number;

  /**
   * Property projects
   * @readonly
   *
   * @description
   * Projects and articles by position, drafts included.
   *
   * @type {readonly AdminProject[]}
   */
  readonly projects: readonly AdminProject[];
  // #endregion
}

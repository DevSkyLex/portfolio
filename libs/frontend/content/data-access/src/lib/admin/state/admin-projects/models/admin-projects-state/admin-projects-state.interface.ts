import type { CallState } from '@vfortin/web-http';
import type { AdminProject } from '@internal/content-web-data-access/lib/admin/models/admin-project/admin-project.type';

/**
 * Interface AdminProjectsState
 * @interface AdminProjectsState
 *
 * @description
 * Page-scoped project collection and independent load/write/preview call states.
 */
export interface AdminProjectsState {
  // #region Properties
  /**
   * Property version
   * @readonly
   *
   * @description
   * List version sent by a reorder; 0 before the first load.
   *
   * @type {number}
   */
  readonly version: number;

  /**
   * Property projects
   * @readonly
   *
   * @description
   * Administrator project rows loaded for the current page.
   *
   * @type {readonly AdminProject[]}
   */
  readonly projects: readonly AdminProject[];

  /**
   * Property loadCallState
   * @readonly
   *
   * @description
   * Load status and normalized error for collection or single-project requests.
   *
   * @type {CallState}
   */
  readonly loadCallState: CallState;

  /**
   * Property writeCallState
   * @readonly
   *
   * @description
   * Status and normalized error of the writes: revision, publication, order, copy and deletion.
   *
   * @type {CallState}
   */
  readonly writeCallState: CallState;

  /**
   * Property previewCallState
   * @readonly
   *
   * @description
   * Status and normalized error of the latest preview.
   *
   * @type {CallState}
   */
  readonly previewCallState: CallState;
  // #endregion
}

import type { AdminLink } from '@internal/web-shell/lib/admin/layouts/admin-layout/models/admin-link/admin-link.interface';

/**
 * Interface AdminLinkGroup
 * @interface AdminLinkGroup
 *
 * @description
 * Administration sections listed together in the sidebar.
 */
export interface AdminLinkGroup {
  // #region Properties
  /**
   * Property id
   * @readonly
   *
   * @description
   * Stable key of the group, also the suffix of its title's element id.
   *
   * @type {'main' | 'content' | 'settings'}
   */
  readonly id: 'main' | 'content' | 'settings';

  /**
   * Property label
   * @readonly
   *
   * @description
   * Localized title naming the group's list, `null` for the first group, which needs none.
   *
   * @type {string | null}
   */
  readonly label: string | null;

  /**
   * Property links
   * @readonly
   *
   * @description
   * Sections of the group, in reading order.
   *
   * @type {readonly AdminLink[]}
   */
  readonly links: readonly AdminLink[];
  // #endregion
}

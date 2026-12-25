import type { CallState } from '@vfortin/web-http';
import type { AdminSiteSettings } from '@internal/content-web-data-access/lib/admin/models/admin-site-settings/admin-site-settings.interface';

/**
 * Interface AdminSiteSettingsState
 * @interface AdminSiteSettingsState
 *
 * @description
 * State of `AdminSiteSettingsStore`.
 */
export interface AdminSiteSettingsState {
  // #region Properties
  /**
   * Property settings
   * @readonly
   *
   * @description
   * Settings last read or written, `null` before the first read.
   *
   * @type {AdminSiteSettings | null}
   */
  readonly settings: AdminSiteSettings | null;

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

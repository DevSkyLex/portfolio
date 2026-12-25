import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { AdminSiteSettingsDto, SiteSettingsRequest } from '@vfortin/content-contracts';
import { type Observable, map } from 'rxjs';
import { ADMIN_SITE_SETTINGS_ENDPOINT } from '@internal/content-web-data-access/lib/admin/constants/admin-site-settings-endpoint.constants';
import type { AdminSiteSettings } from '@internal/content-web-data-access/lib/admin/models/admin-site-settings/admin-site-settings.interface';
import { ifMatch } from '@internal/content-web-data-access/lib/admin/utils/if-match/if-match.utils';
import { toAdminSiteSettings } from '@internal/content-web-data-access/lib/admin/adapters/admin-site-settings/admin-site-settings.adapter';

/**
 * Service AdminSiteSettingsApiService
 * @class AdminSiteSettingsApiService
 *
 * @description
 * Administrator HTTP adapter of the site settings: read, and revision with `If-Match` on the
 * version last read or written.
 */
@Injectable({ providedIn: 'root' })
export class AdminSiteSettingsApiService {
  // #region Properties
  /**
   * Property http
   * @readonly
   *
   * @description
   * Angular HTTP client, behind the identity interceptor of the admin area.
   *
   * @type {HttpClient}
   */
  private readonly http: HttpClient = inject<HttpClient>(HttpClient);
  // #endregion

  // #region Methods
  /**
   * Method get
   * @method get
   *
   * @description
   * Reads the settings.
   *
   * @returns {Observable<AdminSiteSettings>} Settings with their version.
   */
  public get(): Observable<AdminSiteSettings> {
    return this.http
      .get<AdminSiteSettingsDto>(ADMIN_SITE_SETTINGS_ENDPOINT)
      .pipe(map(toAdminSiteSettings));
  }

  /**
   * Method revise
   * @method revise
   *
   * @description
   * Replaces the settings if they still have the version of `current`; a stale one answers 412.
   *
   * @param {AdminSiteSettings} current - Settings last read or written.
   * @param {SiteSettingsRequest} body - Revision.
   *
   * @returns {Observable<AdminSiteSettings>} Revised settings with their new version.
   */
  public revise(
    current: AdminSiteSettings,
    body: SiteSettingsRequest,
  ): Observable<AdminSiteSettings> {
    return this.http
      .put<AdminSiteSettingsDto>(ADMIN_SITE_SETTINGS_ENDPOINT, body, {
        headers: ifMatch(current.version),
      })
      .pipe(map(toAdminSiteSettings));
  }
  // #endregion
}

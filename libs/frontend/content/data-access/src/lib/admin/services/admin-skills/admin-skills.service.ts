import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { AdminSkillsDto, SkillsRequest } from '@vfortin/content-contracts';
import { type Observable, map } from 'rxjs';
import { ADMIN_SKILLS_ENDPOINT } from '@internal/content-web-data-access/lib/admin/constants/admin-skills-endpoint.constants';
import type { AdminSkills } from '@internal/content-web-data-access/lib/admin/models/admin-skills/admin-skills.interface';
import { ifMatch } from '@internal/content-web-data-access/lib/admin/utils/if-match/if-match.utils';
import { toAdminSkills } from '@internal/content-web-data-access/lib/admin/adapters/admin-skills/admin-skills.adapter';

/**
 * Service AdminSkillsApiService
 * @class AdminSkillsApiService
 *
 * @description
 * Administrator HTTP adapter of the skill groups: read, and revision with `If-Match` on the
 * list version last read or written.
 */
@Injectable({ providedIn: 'root' })
export class AdminSkillsApiService {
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
   * Reads the groups.
   *
   * @returns {Observable<AdminSkills>} Groups with the list version.
   */
  public get(): Observable<AdminSkills> {
    return this.http.get<AdminSkillsDto>(ADMIN_SKILLS_ENDPOINT).pipe(map(toAdminSkills));
  }

  /**
   * Method revise
   * @method revise
   *
   * @description
   * Replaces the whole list if it still has the version of `current`; a stale one answers 412.
   *
   * @param {AdminSkills} current - List last read or written.
   * @param {SkillsRequest} body - Revision.
   *
   * @returns {Observable<AdminSkills>} Revised groups with the new list version.
   */
  public revise(current: AdminSkills, body: SkillsRequest): Observable<AdminSkills> {
    return this.http
      .put<AdminSkillsDto>(ADMIN_SKILLS_ENDPOINT, body, {
        headers: ifMatch(current.version),
      })
      .pipe(map(toAdminSkills));
  }
  // #endregion
}

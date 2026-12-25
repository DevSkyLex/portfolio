import {
  toAdminProject,
  toAdminProjectList,
} from '@internal/content-web-data-access/lib/admin/adapters/admin-project/admin-project.adapter';
import { toEditorialArticle } from '@internal/content-web-data-access/lib/adapters/content/content.adapter';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  AdminArticleDto,
  AdminArticleList,
  ArticleOrderRequest,
  ArticlePreviewDto,
  ArticleRevisionRequest,
} from '@vfortin/content-contracts';
import type { EditorialArticle, SiteLocale } from '@vfortin/content-web-model';
import { type Observable, map } from 'rxjs';
import { ADMIN_PROJECTS_ENDPOINT } from '@internal/content-web-data-access/lib/admin/constants/admin-projects-endpoint.constants';
import type { AdminProject } from '@internal/content-web-data-access/lib/admin/models/admin-project/admin-project.type';
import type { AdminProjectList } from '@internal/content-web-data-access/lib/admin/models/admin-project-list/admin-project-list.interface';
import { ifMatch } from '@internal/content-web-data-access/lib/admin/utils/if-match/if-match.utils';

/**
 * Service AdminProjectsApiService
 * @class AdminProjectsApiService
 *
 * @description
 * Calls the same-origin administrator article API; the identity interceptor supplies the access token.
 */
@Injectable({ providedIn: 'root' })
export class AdminProjectsApiService {
  // #region Properties
  /**
   * Property http
   * @readonly
   *
   * @description
   * Angular HTTP client used for administrator article requests.
   *
   * @type {HttpClient}
   */
  private readonly http: HttpClient = inject<HttpClient>(HttpClient);
  // #endregion

  // #region Methods
  /**
   * Method list
   * @method list
   *
   * @description
   * Loads the publications without the version of their list, for the consumers that never reorder them.
   *
   * @returns {Observable<AdminProject[]>} Project list response, or an observable error from the HTTP request.
   */
  public list(): Observable<AdminProject[]> {
    return this.versionedList().pipe(
      map((list: AdminProjectList): AdminProject[] => [...list.projects]),
    );
  }

  /**
   * Method versionedList
   * @method versionedList
   *
   * @description
   * Loads the publications by position with the version of the list that `reorder` quotes.
   *
   * @returns {Observable<AdminProjectList>} List, or the HTTP error.
   */
  public versionedList(): Observable<AdminProjectList> {
    return this.http.get<AdminArticleList>(ADMIN_PROJECTS_ENDPOINT).pipe(map(toAdminProjectList));
  }

  /**
   * Method reorder
   * @method reorder
   *
   * @description
   * Stores the order of the publications.
   *
   * @param {number} version - List version supplied in the `If-Match` header.
   * @param {readonly string[]} ids - Every publication exactly once, drafts included.
   *
   * @returns {Observable<AdminProjectList>} Reordered list, or the HTTP error.
   */
  public reorder(version: number, ids: readonly string[]): Observable<AdminProjectList> {
    const body: ArticleOrderRequest = { ids: [...ids] };
    return this.http
      .put<AdminArticleList>(`${ADMIN_PROJECTS_ENDPOINT}/order`, body, {
        headers: ifMatch(version),
      })
      .pipe(map(toAdminProjectList));
  }

  /**
   * Method duplicate
   * @method duplicate
   *
   * @description
   * Copies a publication into a new draft, last in the order; the server marks its title as a copy.
   *
   * @param {string} id - Publication to copy.
   *
   * @returns {Observable<AdminProject>} Created draft at version 1, or the HTTP error.
   */
  public duplicate(id: string): Observable<AdminProject> {
    return this.http
      .post<AdminArticleDto>(`${ADMIN_PROJECTS_ENDPOINT}/${encodeURIComponent(id)}/duplicate`, null)
      .pipe(map(toAdminProject));
  }

  /**
   * Method remove
   * @method remove
   *
   * @description
   * Deletes a draft; the server refuses a published one (409 `content.article-published`).
   *
   * @param {string} id - Draft to delete.
   * @param {number} version - Version supplied in the `If-Match` header.
   *
   * @returns {Observable<void>} Completion, or the HTTP error.
   */
  public remove(id: string, version: number): Observable<void> {
    return this.http.delete<void>(`${ADMIN_PROJECTS_ENDPOINT}/${encodeURIComponent(id)}`, {
      headers: ifMatch(version),
    });
  }

  /**
   * Method preview
   * @method preview
   *
   * @description
   * Loads the stored publication, draft or not, as its public page shows it.
   *
   * @param {string} id - Publication to preview.
   * @param {SiteLocale} locale - Language of the page; a missing English text reads in French.
   *
   * @returns {Observable<EditorialArticle>} Public view model, or the HTTP error.
   */
  public preview(id: string, locale: SiteLocale): Observable<EditorialArticle> {
    return this.http
      .get<ArticlePreviewDto>(`${ADMIN_PROJECTS_ENDPOINT}/${encodeURIComponent(id)}/preview`, {
        params: { locale },
      })
      .pipe(map(toEditorialArticle));
  }

  /**
   * Method get
   * @method get
   *
   * @description
   * Loads one project by encoded identifier for the edit form.
   *
   * @param {string} id - Project identifier from the administrator route.
   *
   * @returns {Observable<AdminProject>} Project response, or an observable error from the HTTP request.
   */
  public get(id: string): Observable<AdminProject> {
    return this.http
      .get<AdminArticleDto>(`${ADMIN_PROJECTS_ENDPOINT}/${encodeURIComponent(id)}`)
      .pipe(map(toAdminProject));
  }

  /**
   * Method create
   * @method create
   *
   * @description
   * Adds a draft project; the server derives its slug from the French title.
   *
   * @param {ArticleRevisionRequest} body - Content of the new project.
   * @returns {Observable<AdminProject>} Created project at version 1.
   */
  public create(body: ArticleRevisionRequest): Observable<AdminProject> {
    return this.http.post<AdminArticleDto>(ADMIN_PROJECTS_ENDPOINT, body).pipe(map(toAdminProject));
  }

  /**
   * Method revise
   * @method revise
   *
   * @description
   * Saves a project revision using the loaded version as an optimistic concurrency precondition.
   *
   * @param {string} id - Project identifier to revise.
   * @param {number} version - Version supplied in the `If-Match` header.
   * @param {ArticleRevisionRequest} body - Validated revision request to persist.
   *
   * @returns {Observable<AdminProject>} Updated project response, or an observable conflict/transport error.
   */
  public revise(
    id: string,
    version: number,
    body: ArticleRevisionRequest,
  ): Observable<AdminProject> {
    return this.http
      .put<AdminArticleDto>(`${ADMIN_PROJECTS_ENDPOINT}/${encodeURIComponent(id)}`, body, {
        headers: ifMatch(version),
      })
      .pipe(map(toAdminProject));
  }

  /**
   * Method publish
   * @method publish
   *
   * @description
   * Publishes the project only if it still has the version loaded by the editor.
   *
   * @param {string} id - Project identifier to publish.
   * @param {number} version - Version supplied in the `If-Match` header.
   *
   * @returns {Observable<AdminProject>} Published project response, or an observable conflict/transport error.
   */
  public publish(id: string, version: number): Observable<AdminProject> {
    return this.http
      .post<AdminArticleDto>(`${ADMIN_PROJECTS_ENDPOINT}/${encodeURIComponent(id)}/publish`, null, {
        headers: ifMatch(version),
      })
      .pipe(map(toAdminProject));
  }

  /**
   * Method unpublish
   * @method unpublish
   *
   * @description
   * Removes the project from the public site only if its version still matches the editor's version.
   *
   * @param {string} id - Project identifier to unpublish.
   * @param {number} version - Version supplied in the `If-Match` header.
   *
   * @returns {Observable<AdminProject>} Unpublished project response, or an observable conflict/transport error.
   */
  public unpublish(id: string, version: number): Observable<AdminProject> {
    return this.http
      .post<AdminArticleDto>(
        `${ADMIN_PROJECTS_ENDPOINT}/${encodeURIComponent(id)}/unpublish`,
        null,
        {
          headers: ifMatch(version),
        },
      )
      .pipe(map(toAdminProject));
  }
  // #endregion
}

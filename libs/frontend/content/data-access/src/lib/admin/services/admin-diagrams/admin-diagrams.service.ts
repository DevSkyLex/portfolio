import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  ArchitecturePreviewDto,
  ArchitecturePreviewRequest,
} from '@vfortin/content-contracts';
import { type Observable, map } from 'rxjs';
import { toArchitecturePreview } from '@internal/content-web-data-access/lib/admin/adapters/architecture-preview/architecture-preview.adapter';
import { ADMIN_ARCHITECTURE_PREVIEW_ENDPOINT } from '@internal/content-web-data-access/lib/admin/constants/admin-diagrams-endpoint.constants';
import type { ArchitecturePreview } from '@internal/content-web-data-access/lib/admin/models/architecture-preview/architecture-preview.type';

/**
 * Service AdminDiagramsApiService
 * @class AdminDiagramsApiService
 *
 * @description
 * Administrator HTTP adapter of the diagrams of an article (D40): the service parses and lays out an
 * architecture source without storing it.
 */
@Injectable({ providedIn: 'root' })
export class AdminDiagramsApiService {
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
   * Method previewArchitecture
   * @method previewArchitecture
   *
   * @description
   * Lays out a source as typed, never trimmed, so that the lines of the errors are its own.
   *
   * @param {string} source - Source of at most `ARCHITECTURE_LIMITS.source` characters.
   *
   * @returns {Observable<ArchitecturePreview>} Drawing, or errors of the source.
   */
  public previewArchitecture(source: string): Observable<ArchitecturePreview> {
    const body: ArchitecturePreviewRequest = { source };
    return this.http
      .post<ArchitecturePreviewDto>(ADMIN_ARCHITECTURE_PREVIEW_ENDPOINT, body)
      .pipe(map(toArchitecturePreview));
  }
  // #endregion
}

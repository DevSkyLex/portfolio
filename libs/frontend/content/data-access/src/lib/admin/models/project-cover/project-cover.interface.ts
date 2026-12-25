import type { ProjectCoverImage } from '@internal/content-web-data-access/lib/admin/models/project-cover/project-cover-image.interface';

/**
 * Interface ProjectCover
 * @interface ProjectCover
 *
 * @description
 * Cover image of a loaded project, with the optional phone capture shown in front of a landscape cover
 * on a card of the whole column (home page) and in the header of the article.
 */
export interface ProjectCover extends ProjectCoverImage {
  // #region Properties
  /**
   * Property phone
   * @readonly
   *
   * @description
   * Phone capture, absent or `null` when there is none.
   *
   * @type {ProjectCoverImage | null | undefined}
   */
  readonly phone?: ProjectCoverImage | null;
  // #endregion
}

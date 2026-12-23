import type { ProjectCoverImageDraft } from '@internal/content-web-data-access/lib/admin/models/project-cover/project-cover-image-draft.interface';

/**
 * Interface ProjectCoverDraft
 * @interface ProjectCoverDraft
 *
 * @description
 * Cover as the form edits it, with its phone capture; an empty `media` means the project has no cover
 * and serializes to `null`, whatever the phone capture holds.
 */
export interface ProjectCoverDraft extends ProjectCoverImageDraft {
  // #region Properties
  /**
   * Property phone
   *
   * @description
   * Phone capture shown in front of a landscape cover on the home page and at the top of the article;
   * an empty `media` means none.
   *
   * @type {ProjectCoverImageDraft}
   */
  phone: ProjectCoverImageDraft;
  // #endregion
}

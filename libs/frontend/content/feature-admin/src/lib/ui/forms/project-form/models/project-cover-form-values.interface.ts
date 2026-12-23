import type { ProjectCoverImageFormValues } from '@internal/content-web-feature-admin/lib/ui/forms/project-form/models/project-cover-image-form-values.interface';

/**
 * Interface ProjectCoverFormValues
 * @interface ProjectCoverFormValues
 *
 * @description
 * Cover edited in the properties panel, with its phone capture; an empty `media` means no cover, and
 * then no phone capture either.
 */
export interface ProjectCoverFormValues extends ProjectCoverImageFormValues {
  // #region Properties
  /**
   * Property phone
   *
   * @description
   * Phone capture shown in front of a landscape cover on the home page and at the top of the article;
   * an empty `media` means none.
   *
   * @type {ProjectCoverImageFormValues}
   */
  phone: ProjectCoverImageFormValues;
  // #endregion
}

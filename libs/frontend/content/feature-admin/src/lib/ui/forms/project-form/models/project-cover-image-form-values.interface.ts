import type { BilingualText } from '@internal/content-web-feature-admin/lib/ui/forms/project-form/models/bilingual-text.interface';

/**
 * Interface ProjectCoverImageFormValues
 * @interface ProjectCoverImageFormValues
 *
 * @description
 * One picture of the cover edited in the properties panel; always present so that its alternative
 * texts bind to fields, an empty `media` meaning no picture.
 */
export interface ProjectCoverImageFormValues {
  // #region Properties
  /**
   * Property media
   *
   * @description
   * Identifier of the chosen media, or an empty string without picture.
   *
   * @type {string}
   */
  media: string;

  /**
   * Property alt
   *
   * @description
   * French and English alternative texts of the picture.
   *
   * @type {BilingualText}
   */
  alt: BilingualText;
  // #endregion
}

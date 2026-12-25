import type { BilingualText } from '@internal/content-web-data-access/lib/admin/models/bilingual-text/bilingual-text.interface';

/**
 * Interface ProjectCoverImageDraft
 * @interface ProjectCoverImageDraft
 *
 * @description
 * One picture of the cover as the form edits it: always present so that its alternative texts bind to
 * fields; an empty `media` means there is no picture.
 */
export interface ProjectCoverImageDraft {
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
   * French and English alternative texts; an empty English text means no translation yet.
   *
   * @type {BilingualText}
   */
  alt: BilingualText;
  // #endregion
}

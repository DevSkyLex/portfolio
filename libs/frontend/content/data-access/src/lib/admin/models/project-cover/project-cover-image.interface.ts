/**
 * Interface ProjectCoverImage
 * @interface ProjectCoverImage
 *
 * @description
 * One picture of a loaded project's cover: the uploaded media and its localized alternative text.
 */
export interface ProjectCoverImage {
  // #region Properties
  /**
   * Property media
   * @readonly
   *
   * @description
   * Identifier (UUID) of the uploaded media.
   *
   * @type {string}
   */
  readonly media: string;

  /**
   * Property alt
   * @readonly
   *
   * @description
   * French alternative text, possibly empty in a draft, and its English translation when present.
   *
   * @type {{ readonly fr: string; readonly en?: string }}
   */
  readonly alt: { readonly fr: string; readonly en?: string };
  // #endregion
}

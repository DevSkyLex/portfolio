/**
 * Interface AdminMedia
 * @interface AdminMedia
 *
 * @description
 * Uploaded media as the administrator sees it: its id, the URL of its file and its intrinsic size.
 */
export interface AdminMedia {
  // #region Properties
  /**
   * Property id
   * @readonly
   *
   * @description
   * Media identifier (UUID) referenced by figures, covers and the logos of the timeline.
   *
   * @type {string}
   */
  readonly id: string;

  /**
   * Property kind
   * @readonly
   *
   * @description
   * `image`, `video` (D57) or `document` (D62); only an image can be a cover or a logo, only a document
   * can be a CV.
   */
  readonly kind: 'image' | 'video' | 'document';

  /**
   * Property src
   * @readonly
   *
   * @description
   * Same-origin URL of the file: full WebP, MP4 or PDF (`/media/<uuid>.webp`, `.mp4`, `.pdf`).
   *
   * @type {string}
   */
  readonly src: string;

  /**
   * Property width
   * @readonly
   *
   * @description
   * Intrinsic width in pixels, 0 for a document.
   *
   * @type {number}
   */
  readonly width: number;

  /**
   * Property height
   * @readonly
   *
   * @description
   * Intrinsic height in pixels, 0 for a document.
   *
   * @type {number}
   */
  readonly height: number;

  /**
   * Property bytes
   * @readonly
   *
   * @description
   * Size of that file in bytes.
   *
   * @type {number}
   */
  readonly bytes: number;
  // #endregion
}

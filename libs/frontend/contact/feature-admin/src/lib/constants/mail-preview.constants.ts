/**
 * Constant MAIL_PREVIEW_DELAY_MS
 *
 * @description
 * Pause in the typing after which the preview is rendered again.
 *
 * @type {number}
 */
export const MAIL_PREVIEW_DELAY_MS: number = 400;

/**
 * Constant MAIL_COLUMNS
 *
 * @description
 * Classes of the form of a mail and its preview: beside each other on a wide page, one above the other below.
 *
 * @type {string}
 */
export const MAIL_COLUMNS: string =
  'grid grid-cols-1 items-start gap-5 @min-[1180px]:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]';

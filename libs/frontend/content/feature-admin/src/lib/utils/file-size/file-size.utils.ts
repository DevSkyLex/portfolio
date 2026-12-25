/** Bytes of a kilobyte and of a megabyte, as file managers and the site count them. */
const KILOBYTE: number = 1_000;
const MEGABYTE: number = 1_000_000;

/**
 * Function fileSize
 *
 * @description
 * Size of a file as the site writes it: whole kilobytes under a megabyte (never « 0 »), then megabytes
 * with one decimal.
 *
 * @param {number} bytes - Size in bytes.
 * @param {string} locale - Language of the administration.
 *
 * @returns {string} Size with its unit, such as « 184 ko ».
 */
export function fileSize(bytes: number, locale: string): string {
  const large: boolean = bytes >= MEGABYTE;
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: large ? 'megabyte' : 'kilobyte',
    maximumFractionDigits: large ? 1 : 0,
  }).format(large ? bytes / MEGABYTE : Math.max(1, bytes / KILOBYTE));
}

import type { BilingualText } from '@internal/content-web-data-access/lib/admin/models/bilingual-text/bilingual-text.interface';

/**
 * Function emptyText
 *
 * @description
 * Form pair without any text.
 *
 * @returns {BilingualText} Empty pair.
 */
export function emptyText(): BilingualText {
  return { fr: '', en: '' };
}

/**
 * Function trimmedText
 *
 * @description
 * Trims both languages of a form pair.
 *
 * @param {BilingualText} value - Form text.
 *
 * @returns {BilingualText} Trimmed text.
 */
export function trimmedText(value: BilingualText): BilingualText {
  return { fr: value.fr.trim(), en: value.en.trim() };
}

/**
 * Function optionalText
 *
 * @description
 * Request value of an optional text: `null` when both languages are blank. A single blank language is
 * sent as it is, which the API refuses (400): the form reports it first.
 *
 * @param {BilingualText} value - Form text.
 *
 * @returns {BilingualText | null} Trimmed text, or `null`.
 */
export function optionalText(value: BilingualText): BilingualText | null {
  const text: BilingualText = trimmedText(value);
  return text.fr === '' && text.en === '' ? null : text;
}

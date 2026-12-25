import { InvalidValueError } from '@internal/content-domain/lib/errors/domain-error';
import {
  LOCALES,
  type Locale,
} from '@internal/content-domain/lib/values/localized-text/localized-text';

/**
 * Type TextPair
 * @type TextPair
 *
 * @description
 * Text written in both languages. Unlike `LocalizedText`, English never falls back on French: a text
 * that replaces one of the site exists in both languages or not at all.
 */
export type TextPair = Readonly<Record<Locale, string>>;

/**
 * Function textPair
 *
 * @description
 * Trims a text and checks it in both languages.
 *
 * @param {string} field - Contract path of the text.
 * @param {TextPair} value - Text as received.
 * @param {number} max - Longest text per language.
 * @throws {InvalidValueError} Naming `<field>.<locale>` for the first empty or too long text.
 * @returns {TextPair} Trimmed text.
 */
export function textPair(field: string, value: TextPair, max: number): TextPair {
  const pair: TextPair = { fr: value.fr.trim(), en: value.en.trim() };
  for (const locale of LOCALES) {
    if (pair[locale] === '') {
      throw new InvalidValueError(`${field}.${locale}`, 'a text is required in both languages');
    }
    if (pair[locale].length > max) {
      throw new InvalidValueError(`${field}.${locale}`, `at most ${max} characters`);
    }
  }
  return pair;
}

/** Hyphen before an inverted pronoun, « utilisent-ils », and both hyphens of « existe-t-il ». */
const INVERSION: RegExp = /-(?=(?:t-)?(?:je|tu|ils?|elles?|on|nous|vous|ce)(?!\p{L}))/giu;

/**
 * Function bindPunctuation
 *
 * @description
 * Binds the French punctuation marks to the word they belong to with no-break spaces, and an inverted
 * pronoun to its verb with a word joiner. The administration holds plain spaces and hyphens, as a keyboard
 * types them, and a narrow column would start a line with the colon or with the pronoun. The hyphen stays
 * the plain one: the typeface has no glyph for the no-break hyphen.
 *
 * @param {string | null} text - Text typed by the owner; `null` where they left the text of the site.
 *
 * @returns {string | null} Same text, whose line breaks never separate a mark from its word.
 */
export function bindPunctuation(text: string): string;
export function bindPunctuation(text: string | null): string | null;
export function bindPunctuation(text: string | null): string | null {
  if (text === null) return null;
  return text
    .replace(/ (?=[:;?!»])/g, '\u00a0')
    .replace(/« /g, '«\u00a0')
    .replace(INVERSION, '-\u2060');
}

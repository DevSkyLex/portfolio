/**
 * Pattern LEAD_SENTENCE
 *
 * @description
 * First sentence, closing quotes included, then the next one. A full stop followed by a lowercase letter
 * is an abbreviation, not the end of a sentence, and so is the one of a title before a name. The titles are
 * listed: « API. » or « C. » is as short, and ends a sentence.
 */
const LEAD_SENTENCE: RegExp =
  /^(.*?(?<!(?<!\p{L})(?:MM?|Mrs?|Ms|Dr|Pr(?:of)?|St))[.!?…]+(?:\s?[»”"’)])*)\s+(?=[^\p{Ll}\s])(.+)$/su;

/**
 * Function splitLeadSentence
 *
 * @description
 * Separates the first sentence of a statement from the rest, so that a section can set them in two inks.
 * A pattern and not `Intl.Segmenter`: the server and the browser must cut at the same place.
 *
 * @param {string} statement - Statement of the profile.
 *
 * @returns {{ readonly lead: string; readonly rest: string }} First sentence, and what follows it (empty
 * when the statement is a single sentence).
 */
export function splitLeadSentence(statement: string): {
  readonly lead: string;
  readonly rest: string;
} {
  const text: string = statement.trim();
  const [, lead, rest]: (string | undefined)[] = LEAD_SENTENCE.exec(text) ?? [];
  return { lead: lead ?? text, rest: rest ?? '' };
}

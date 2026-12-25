/**
 * Constant ADDRESS
 * @readonly
 *
 * @description
 * One bare mailbox: the characters of the HTML e-mail input and a dotted domain. Separators, quotes and
 * angle brackets are refused, since they could add a recipient or a display name to a header.
 *
 * @type {RegExp}
 */
const ADDRESS: RegExp =
  /^[\w.!#$%&'*+/=?^`{|}~-]+@[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?)+$/i;

/**
 * Function wellFormed
 *
 * @description
 * Replaces the lone half of an emoji, which a length limit can leave at the end of a text: Postgres refuses it in
 * the stored mail, and the message would be lost with it.
 * @param {string} value - Text typed by a person.
 * @returns {string} Text that every encoding accepts.
 */
function wellFormed(value: string): string {
  return value.replace(/\p{Cs}/gu, '\ufffd');
}

/**
 * Function isMailAddress
 *
 * @description
 * Tells whether a value is one bare address that can safely become the recipient of a mail.
 * @param {string} value - Trimmed address to check.
 * @returns {boolean} Whether the value names exactly one mailbox.
 */
export function isMailAddress(value: string): boolean {
  return ADDRESS.test(value);
}

/**
 * Function singleLine
 *
 * @description
 * Collapses control characters, line breaks and runs of spaces into one space, so that a value cannot
 * start a second header or hide text.
 * @param {string} value - Text that will be shown or sent on one line.
 * @returns {string} Trimmed single-line text.
 */
export function singleLine(value: string): string {
  return wellFormed(value)
    .replace(/[\p{Cc}\p{Zl}\p{Zp}\s]+/gu, ' ')
    .trim();
}

/**
 * Function plainText
 *
 * @description
 * Normalizes line breaks and removes the other control characters of a text of several lines.
 * @param {string} value - Text typed by the visitor or the owner.
 * @returns {string} Trimmed text with `\n` line breaks.
 */
export function plainText(value: string): string {
  return wellFormed(value)
    .replace(/\r\n?/g, '\n')
    .replace(/[^\P{Cc}\n\t]/gu, '')
    .trim();
}

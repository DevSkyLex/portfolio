import { MAIL_VARIABLE_LABELS } from '@internal/contact-web-feature-admin/lib/constants/mail-variables.constants';

/**
 * Constant VARIABLE
 *
 * @description
 * One `{{variable}}`, as the contact service reads it.
 *
 * @type {RegExp}
 */
const VARIABLE: RegExp = /\{\{\s*([a-z]+)\s*\}\}/g;

/**
 * Constant QUOTED
 *
 * @description
 * Something short between two pairs of braces, which an error can quote.
 *
 * @type {RegExp}
 */
const QUOTED: RegExp = /\{\{[^{}\n]{0,40}\}\}/;

/**
 * Function variableCode
 *
 * @description
 * What a template holds in the place of a variable.
 *
 * @param {string} variable - Variable of the service.
 *
 * @returns {string} Its code.
 */
export function variableCode(variable: string): string {
  return `{{${variable}}}`;
}

/**
 * Function unknownVariable
 *
 * @description
 * First code of a text that the service would refuse, with its own rule: once the known variables are taken out,
 * no pair of braces is left.
 *
 * @param {string} text - Subject or message of a template.
 * @param {readonly string[]} variables - Variables of its kind.
 *
 * @returns {string | null} Code to quote, the pair of braces that stands alone, or `null` when the text is accepted.
 */
export function unknownVariable(text: string, variables: readonly string[]): string | null {
  const rest: string = text.replace(VARIABLE, (code: string, name: string): string =>
    variables.includes(name) ? '' : code,
  );
  return QUOTED.exec(rest)?.[0] ?? /\{\{|\}\}/.exec(rest)?.[0] ?? null;
}

/**
 * Function readableText
 *
 * @description
 * Text of a template on one line, each variable by its name between brackets, for a list.
 *
 * @param {string} text - Subject or message of a template.
 *
 * @returns {string} Text to read.
 */
export function readableText(text: string): string {
  return text
    .replace(VARIABLE, (code: string, name: string): string => {
      const label: string | undefined = MAIL_VARIABLE_LABELS.get(name);
      return label ? `[${label.toLocaleLowerCase()}]` : code;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Constant SUMMARY_LENGTH
 *
 * @description
 * Characters of a summary: enough to fill a row of the widest page, little enough to be read out as its name.
 *
 * @type {number}
 */
const SUMMARY_LENGTH: number = 200;

/**
 * Function mailSummary
 *
 * @description
 * Start of a template that tells it from the others: its subject, then its message without the greeting, which they
 * share.
 *
 * @param {string} subject - Subject of the template.
 * @param {string} body - Message of the template.
 *
 * @returns {string} Text to read.
 */
export function mailSummary(subject: string, body: string): string {
  const message: string = body.replace(/^[^\n]{1,80},[^\S\n]*\n\s*(?=\S)/, '');
  const text: string = `${readableText(subject)} · ${readableText(message)}`;
  return text.length > SUMMARY_LENGTH ? `${text.slice(0, SUMMARY_LENGTH).trimEnd()}…` : text;
}

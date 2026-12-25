import type { AdminMailTemplate } from '@internal/contact-web-data-access/lib/models/admin-mail/admin-mail-template.interface';
import type { ReplyDraft } from '@internal/contact-web-data-access/lib/models/admin-reply/reply-draft.interface';
import type { ReplyVariables } from '@internal/contact-web-data-access/lib/models/admin-reply/reply-variables.interface';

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
 * Function fillMailTemplate
 *
 * @description
 * Replaces the variables in one pass with the rule of the service: a value that looks like a variable stays as
 * typed, and a line whose variables are all empty disappears.
 *
 * @param {string} text - Text of a reply template.
 * @param {ReplyVariables} variables - Values for the open message.
 *
 * @returns {string} Final text.
 */
export function fillMailTemplate(text: string, variables: ReplyVariables): string {
  const values: ReadonlyMap<string, string> = new Map<string, string>(Object.entries(variables));
  return text
    .split('\n')
    .flatMap((line: string): string[] => {
      const used: string[] = [...line.matchAll(VARIABLE)].map(
        ([, name = '']: RegExpExecArray): string => values.get(name) ?? '',
      );
      return used.length > 0 && used.every((value: string): boolean => value === '')
        ? []
        : [
            line.replace(
              VARIABLE,
              (_match: string, name: string): string => values.get(name) ?? '',
            ),
          ];
    })
    .join('\n');
}

/**
 * Function toReplyDraft
 *
 * @description
 * Starts a reply from a template, in the language of the message. The owner edits the result, so the server
 * never sees the variables.
 *
 * @param {AdminMailTemplate} template - Chosen reply template.
 * @param {'fr' | 'en'} locale - Language of the message.
 * @param {ReplyVariables} variables - Values for the message.
 *
 * @returns {ReplyDraft} Text to edit.
 */
export function toReplyDraft(
  template: AdminMailTemplate,
  locale: 'fr' | 'en',
  variables: ReplyVariables,
): ReplyDraft {
  return {
    subject: fillMailTemplate(template.subject[locale] ?? template.subject.fr, variables),
    body: fillMailTemplate(template.body[locale] ?? template.body.fr, variables),
  };
}

import { singleLine, TEMPLATE_VARIABLE, type ContactLocale } from '@vfortin/contact-domain';
import { SITE_NAME } from '@internal/contact-application/lib/mail/mail-settings';

/**
 * Type MailValues
 * @type MailValues
 *
 * @description
 * Text of each variable of a template; an empty text means that the visitor gave none.
 *
 * @type {Readonly<Record<string, string>>}
 */
export type MailValues = Readonly<Record<string, string>>;

/**
 * Interface RenderedMail
 * @interface RenderedMail
 *
 * @description
 * Subject and both bodies of a mail.
 */
export interface RenderedMail {
  // #region Properties
  /**
   * Property subject
   * @readonly
   *
   * @description
   * Single-line subject.
   *
   * @type {string}
   */
  readonly subject: string;

  /**
   * Property html
   * @readonly
   *
   * @description
   * Complete HTML document.
   *
   * @type {string}
   */
  readonly html: string;

  /**
   * Property text
   * @readonly
   *
   * @description
   * Plain-text alternative.
   *
   * @type {string}
   */
  readonly text: string;
  // #endregion
}

/**
 * Interface MailDraft
 * @interface MailDraft
 *
 * @description
 * Final text of a mail, before its layout.
 */
export interface MailDraft {
  // #region Properties
  /**
   * Property locale
   * @readonly
   *
   * @description
   * Language of the text, given to screen readers.
   *
   * @type {ContactLocale}
   */
  readonly locale: ContactLocale;

  /**
   * Property subject
   * @readonly
   *
   * @description
   * Subject with its variables already replaced.
   *
   * @type {string}
   */
  readonly subject: string;

  /**
   * Property body
   * @readonly
   *
   * @description
   * Plain text with its variables already replaced.
   *
   * @type {string}
   */
  readonly body: string;

  /**
   * Property siteUrl
   * @readonly
   *
   * @description
   * Address of the site shown in the footer.
   *
   * @type {string}
   */
  readonly siteUrl: string;

  /**
   * Property notice
   * @readonly
   *
   * @description
   * Why the reader receives the mail, or `null` when it is obvious.
   *
   * @type {string | null}
   */
  readonly notice: string | null;
  // #endregion
}

/**
 * Constant LINK
 * @readonly
 *
 * @description
 * An https address in a text, without the punctuation that ends the sentence.
 *
 * @type {RegExp}
 */
const LINK: RegExp = /https:\/\/[^\s<>"]*[^\s<>".,;:!?)\]}'’»]/g;

/**
 * Constant FONT
 * @readonly
 *
 * @description
 * Font stack of the site; the mail loads no font, so most readers see the system one.
 *
 * @type {string}
 */
const FONT: string = "font-family:Geist,system-ui,-apple-system,'Segoe UI',Arial,sans-serif";

/**
 * Constant STYLE
 * @readonly
 *
 * @description
 * Dark colours. The light ones are inline, for the clients that drop this element.
 *
 * @type {string}
 */
const STYLE: string = [
  ':root{color-scheme:light dark;supported-color-schemes:light dark}',
  '@media (prefers-color-scheme:dark){',
  '.page{background-color:#090909!important}',
  '.ink{color:#f8f8f8!important}',
  '.soft{color:#a1a1a1!important}',
  '.rule{border-color:#1e1e1e!important}',
  '}',
].join('');

/**
 * Function escapeHtml
 *
 * @description
 * Makes a text safe inside an element or a quoted attribute.
 * @param {string} text - Untrusted text.
 * @returns {string} Escaped text.
 */
function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Function linkify
 *
 * @description
 * Escapes a line and turns its https addresses into links.
 * @param {string} line - Untrusted line.
 * @returns {string} Safe HTML.
 */
function linkify(line: string): string {
  let html: string = '';
  let end: number = 0;
  for (const match of line.matchAll(LINK)) {
    const url: string = escapeHtml(match[0]);
    html += escapeHtml(line.slice(end, match.index));
    html += `<a class="ink" href="${url}" style="color:#0a0a0a;text-decoration:underline;word-break:break-word">${url}</a>`;
    end = match.index + match[0].length;
  }
  return html + escapeHtml(line.slice(end));
}

/**
 * Function joinPunctuation
 *
 * @description
 * Keeps French double punctuation on the line of its word; a keyboard types a plain space there.
 * @param {string} text - Text of a paragraph.
 * @returns {string} Same text with non-breaking spaces.
 */
function joinPunctuation(text: string): string {
  return text.replace(/ (?=[?!:;»](?:\s|$))/gmu, '\u00a0');
}

/**
 * Function fillTemplate
 *
 * @description
 * Replaces the variables of a text in a single pass: a value that looks like a variable stays as typed. A
 * line whose variables are all empty disappears, which is how an absent company leaves no blank label.
 * @param {string} template - Text of an accepted template.
 * @param {MailValues} values - Text of every variable of its kind.
 * @returns {string} Final text.
 */
export function fillTemplate(template: string, values: MailValues): string {
  return template
    .split('\n')
    .flatMap((line: string): string[] => {
      const used: string[] = [...line.matchAll(TEMPLATE_VARIABLE)].map(
        ([, name = '']): string => values[name] ?? '',
      );
      return used.length > 0 && used.every((value): boolean => value === '')
        ? []
        : [line.replace(TEMPLATE_VARIABLE, (_match, name: string): string => values[name] ?? '')];
    })
    .join('\n');
}

/**
 * Function renderMail
 *
 * @description
 * Lays out the only mail design of the site: the owner's name, the text, a hairline and the address of the
 * site. The HTML and the text come from the same paragraphs, and nothing is loaded from the network.
 * @param {MailDraft} draft - Final text of the mail.
 * @returns {RenderedMail} Subject and both bodies.
 */
export function renderMail(draft: MailDraft): RenderedMail {
  const subject: string = singleLine(draft.subject);
  const paragraphs: string[] = draft.body
    .split(/\n[^\S\n]*\n\s*/)
    .map((paragraph): string => paragraph.trim())
    .filter((paragraph): boolean => paragraph !== '');
  const url: string = escapeHtml(draft.siteUrl);
  const footer: string[] = [
    `<a class="soft" href="${url}" style="color:#5c5c5c;text-decoration:none">${escapeHtml(new URL(draft.siteUrl).host)}</a>`,
    ...(draft.notice === null ? [] : [escapeHtml(draft.notice)]),
  ];
  const html: string = [
    '<!DOCTYPE html>',
    `<html lang="${draft.locale}">`,
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<meta name="color-scheme" content="light dark">',
    '<meta name="supported-color-schemes" content="light dark">',
    `<title>${escapeHtml(subject)}</title>`,
    `<style>${STYLE}</style>`,
    '</head>',
    '<body class="page" style="margin:0;padding:0;background-color:#ffffff">',
    '<table role="presentation" class="page" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#ffffff">',
    '<tr><td align="center" style="padding:56px 24px">',
    '<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;text-align:left">',
    `<tr><td class="ink" style="padding:0 0 40px;${FONT};font-size:16px;line-height:24px;font-weight:600;color:#0a0a0a">${escapeHtml(SITE_NAME)}</td></tr>`,
    `<tr><td class="ink" style="padding:0 0 32px;${FONT};font-size:16px;line-height:26px;color:#0a0a0a;word-break:break-word">`,
    ...paragraphs.map(
      (paragraph): string =>
        `<p style="margin:0 0 20px">${joinPunctuation(paragraph).split('\n').map(linkify).join('<br>')}</p>`,
    ),
    '</td></tr>',
    `<tr><td class="soft rule" style="padding:24px 0 0;border-top:1px solid #e6e6e6;${FONT};font-size:13px;line-height:20px;color:#5c5c5c">${footer.join('<br>')}</td></tr>`,
    '</table>',
    '</td></tr>',
    '</table>',
    '</body>',
    '</html>',
  ].join('\n');
  const text: string = [
    paragraphs.join('\n\n'),
    ['-- ', SITE_NAME, draft.siteUrl, ...(draft.notice === null ? [] : [draft.notice])].join('\n'),
  ].join('\n\n');
  return { subject, html, text: `${text}\n` };
}

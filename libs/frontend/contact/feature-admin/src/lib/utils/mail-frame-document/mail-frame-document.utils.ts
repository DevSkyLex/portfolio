import type { MailScheme } from '@internal/contact-web-feature-admin/lib/models/mail-scheme/mail-scheme.type';

/**
 * Function forceScheme
 *
 * @description
 * Style sheet of a mail with one of its two colour schemes, whatever the system prefers: its media queries become
 * always true or never.
 *
 * @param {string} style - Style sheet with both schemes.
 * @param {MailScheme} scheme - Scheme to keep.
 *
 * @returns {string} Style sheet of that scheme.
 */
function forceScheme(style: string, scheme: MailScheme): string {
  return style
    .replace(/\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)/g, (_query, wanted: string) =>
      wanted === scheme ? '(min-width:0)' : '(max-width:0)',
    )
    .replaceAll('light dark', scheme);
}

/**
 * Function mailFrameDocument
 *
 * @description
 * Document of a mail for the frame of the preview. Its colours follow the administration: a sandboxed frame reads
 * those of the system in Chromium and WebKit, not those of the page around it. Its links keep their look and lose
 * their address: the sandbox opens nothing, and a link without effect would only be one more stop for the keyboard.
 *
 * @param {string} html - Complete document rendered by the service.
 * @param {MailScheme} scheme - Colours of the administration.
 *
 * @returns {string} Document to show.
 */
export function mailFrameDocument(html: string, scheme: MailScheme): string {
  return html
    .replace(/(<a\b[^>]*?)\shref="[^"]*"/g, '$1')
    .replace(
      /<style>([\s\S]*?)<\/style>/,
      (_element, style: string) => `<style>${forceScheme(style, scheme)}</style>`,
    );
}

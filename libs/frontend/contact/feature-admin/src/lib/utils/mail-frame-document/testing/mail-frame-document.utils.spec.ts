import { rendered } from '@internal/contact-web-feature-admin/lib/testing/mails';
import { mailFrameDocument } from '@internal/contact-web-feature-admin/lib/utils/mail-frame-document/mail-frame-document.utils';

/**
 * Constant HTML
 *
 * @description
 * Document of a mail with both colour schemes and one link.
 */
const HTML: string = rendered('Objet', 'Bonjour').html;

describe('mailFrameDocument', () => {
  it('keeps one colour scheme, whatever the system prefers', () => {
    const dark: string = mailFrameDocument(HTML, 'dark');
    expect(dark).toContain(':root{color-scheme:dark}');
    expect(dark).toContain('@media (min-width:0){.page{background:#090909}}');
    const light: string = mailFrameDocument(HTML, 'light');
    expect(light).toContain(':root{color-scheme:light}');
    expect(light).toContain('@media (max-width:0){.page{background:#090909}}');
  });

  it('leaves the texts alone, even when they talk about colour schemes', () => {
    const html: string = rendered('Objet', 'light dark (prefers-color-scheme:dark)').html;
    expect(mailFrameDocument(html, 'light')).toContain(
      '<p>light dark (prefers-color-scheme:dark)</p>',
    );
  });

  it('takes the address of the links, that the sandbox would not open', () => {
    const html: string = mailFrameDocument(HTML, 'dark');
    expect(html).toContain('<a class="ink">exemple.test</a>');
    expect(html).not.toContain('href=');
  });
});

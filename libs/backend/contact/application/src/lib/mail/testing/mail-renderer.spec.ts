import {
  fillTemplate,
  renderMail,
  type RenderedMail,
} from '@internal/contact-application/lib/mail/mail-renderer';

describe('fillTemplate', (): void => {
  it('replaces the variables once: a value is never read as a template', (): void => {
    expect(fillTemplate('{{name}} — {{ email }}', { name: '{{email}}', email: 'a@b.test' })).toBe(
      '{{email}} — a@b.test',
    );
  });

  it('drops a line whose variables are all empty', (): void => {
    expect(
      fillTemplate('Nom : {{name}}\nEntreprise : {{company}}\n\nFin', { name: 'C', company: '' }),
    ).toBe('Nom : C\n\nFin');
    expect(fillTemplate('{{name}} {{company}} {{other}}', { name: 'C', company: '' })).toBe('C  ');
  });

  it('keeps a replacement pattern as typed', (): void => {
    expect(fillTemplate('{{name}}', { name: "$& $1 $'" })).toBe("$& $1 $'");
  });
});

describe('renderMail', (): void => {
  const mail: RenderedMail = renderMail({
    locale: 'fr',
    subject: 'Objet <b>\r\nBcc: x@y.test',
    body: 'Bonjour <script>alert(1)</script> & "vous"\nligne 2\n \n\nVoir https://exemple.test/a?b=1&c="x, puis http://non.test.\n\nhttps://exemple.test/fin.',
    siteUrl: 'https://exemple.test',
    notice: 'Pourquoi <vous> ?',
  });

  it('keeps the subject on one line', (): void => {
    expect(mail.subject).toBe('Objet <b> Bcc: x@y.test');
    expect(mail.html).toContain('<title>Objet &lt;b&gt; Bcc: x@y.test</title>');
  });

  it('escapes everything and makes paragraphs of blank lines', (): void => {
    expect(mail.html).not.toContain('<script>');
    expect(mail.html).toContain(
      '<p style="margin:0 0 20px">Bonjour &lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;vous&quot;<br>ligne 2</p>',
    );
    expect(mail.html.match(/<p /g)).toHaveLength(3);
    expect(mail.html).toContain('Pourquoi &lt;vous&gt; ?');
  });

  it('links https addresses only, without the punctuation around them', (): void => {
    expect(mail.html).toContain('href="https://exemple.test/a?b=1&amp;c="');
    expect(mail.html).toContain('href="https://exemple.test/fin"');
    expect(mail.html).not.toContain('href="http://');
  });

  it('loads nothing and follows the scheme of the reader', (): void => {
    expect(mail.html).not.toMatch(/<img|<link|@import|url\(/);
    expect(mail.html).toContain('<meta name="color-scheme" content="light dark">');
    expect(mail.html).toContain('@media (prefers-color-scheme:dark)');
    expect(mail.html).toContain('max-width:600px');
  });

  it('never leaves a French punctuation mark alone on a line', (): void => {
    const { html, text } = renderMail({
      locale: 'fr',
      subject: 'Re',
      body: 'Au téléphone ? Oui :\nvoir :smile',
      siteUrl: 'https://exemple.test',
      notice: null,
    });
    expect(html).toContain('Au téléphone\u00a0? Oui\u00a0:<br>voir :smile');
    expect(text).toContain('Au téléphone ? Oui :');
  });

  it('gives the same content as text', (): void => {
    expect(mail.text).toBe(
      [
        'Bonjour <script>alert(1)</script> & "vous"',
        'ligne 2',
        '',
        'Voir https://exemple.test/a?b=1&c="x, puis http://non.test.',
        '',
        'https://exemple.test/fin.',
        '',
        '-- ',
        'Valentin Fortin',
        'https://exemple.test',
        'Pourquoi <vous> ?',
        '',
      ].join('\n'),
    );
  });
});

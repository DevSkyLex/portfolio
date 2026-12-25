import {
  mailSummary,
  readableText,
  unknownVariable,
  variableCode,
} from '@internal/contact-web-feature-admin/lib/utils/mail-variables/mail-variables.utils';

describe('variableCode', () => {
  it('writes a variable as a template holds it', () => {
    expect(variableCode('name')).toBe('{{name}}');
  });
});

describe('unknownVariable', () => {
  const variables: readonly string[] = ['name', 'date'];

  it('accepts the variables of the kind, spaces included, and a text without any', () => {
    expect(unknownVariable('Bonjour {{name}}, le {{ date }}.', variables)).toBeNull();
    expect(unknownVariable('Bonjour { name }.', variables)).toBeNull();
  });

  it('quotes the first code that is not a variable of the kind', () => {
    expect(unknownVariable('{{name}} de {{company}} ou {{site}}', variables)).toBe('{{company}}');
    // The service reads lower case letters only.
    expect(unknownVariable('Bonjour {{Name}}', variables)).toBe('{{Name}}');
    expect(unknownVariable('Bonjour {{}}', variables)).toBe('{{}}');
  });

  it('refuses a pair of braces without its other half, or too long to quote', () => {
    expect(unknownVariable('Bonjour {{name', variables)).toBe('{{');
    expect(unknownVariable('Bonjour name}}', variables)).toBe('}}');
    expect(unknownVariable(`{{${'a'.repeat(41)}}}`, variables)).toBe('{{');
  });
});

describe('readableText', () => {
  it('puts a text on one line with the names of its variables', () => {
    expect(readableText(' Reçu le {{date}},\n\nde {{ company }}.  ')).toBe(
      'Reçu le [date], de [entreprise].',
    );
  });

  it('leaves a code that names nothing', () => {
    expect(readableText('Bonjour {{prenom}}')).toBe('Bonjour {{prenom}}');
  });
});

describe('mailSummary', () => {
  it('gives the subject, then the message without the greeting that all the templates share', () => {
    expect(mailSummary('Re: {{subject}}', 'Bonjour {{name}},\n\nJe vous propose un appel.')).toBe(
      'Re: [objet] · Je vous propose un appel.',
    );
  });

  it('keeps a first line that is no greeting, and a greeting without a message', () => {
    expect(mailSummary('Devis', 'Voici mon tarif.\n\nÀ bientôt')).toBe(
      'Devis · Voici mon tarif. À bientôt',
    );
    expect(mailSummary('Devis', 'Bonjour,\n\n')).toBe('Devis · Bonjour,');
  });

  it('cuts what a row could not show', () => {
    const summary: string = mailSummary('Devis', 'mot '.repeat(100));
    expect(summary).toHaveLength(200);
    expect(summary.endsWith('mot…')).toBe(true);
  });
});

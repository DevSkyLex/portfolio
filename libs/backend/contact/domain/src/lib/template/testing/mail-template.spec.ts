import {
  checkVariables,
  MailTemplate,
  type MailTemplateText,
} from '@internal/contact-domain/lib/template/mail-template';

/**
 * Constant now
 * @readonly
 *
 * @description
 * Fixed instant of the changes.
 *
 * @type {Date}
 */
const now: Date = new Date('2026-11-02T10:00:00Z');

/**
 * Constant text
 * @readonly
 *
 * @description
 * Reply template accepted by the domain.
 *
 * @type {MailTemplateText}
 */
const text: MailTemplateText = {
  name: ' Rendez-vous ',
  enabled: true,
  subject: { fr: 'Re : {{subject}}', en: 'Re: {{ subject }}' },
  body: { fr: 'Bonjour {{name}},\r\n\r\nMerci.', en: 'Hello {{name}},\n\nThank you.' },
};

describe('MailTemplate', (): void => {
  it('creates a reply template that is not stored yet', (): void => {
    const template: MailTemplate = MailTemplate.create('t1', text, 5, now);
    expect([template.id, template.version]).toEqual(['t1', 0]);
    expect(template.snapshot()).toMatchObject({
      kind: 'reply',
      name: 'Rendez-vous',
      position: 5,
      body: { fr: 'Bonjour {{name}},\n\nMerci.' },
      updatedAt: now,
    });
  });

  it.each([
    ['name', { name: '' }],
    ['name', { name: 'x'.repeat(81) }],
    ['subject.fr', { subject: { fr: ' ', en: 'Re' } }],
    ['subject.en', { subject: { fr: 'Re', en: null } }],
    ['body.en', { body: { fr: 'Bonjour', en: 'x'.repeat(5001) } }],
  ])('refuses an invalid %s', (field, override): void => {
    expect((): MailTemplate => MailTemplate.create('t1', { ...text, ...override }, 1, now)).toThrow(
      expect.objectContaining({ code: 'contact.invalid-mail', details: [field] }),
    );
  });

  it.each(['{{email}}', '{{Name}}', '{{name', 'name}}', '{{}}', '{{{{name}}}}'])(
    'refuses %s in a reply',
    (value): void => {
      expect((): void => checkVariables('reply', 'body', value)).toThrow(
        expect.objectContaining({ code: 'contact.unknown-variable', details: ['body'] }),
      );
    },
  );

  it('never lets the acknowledgement repeat what the visitor typed', (): void => {
    for (const variable of ['name', 'company', 'message', 'email']) {
      expect((): void => checkVariables('acknowledgement', 'body', `{{${variable}}}`)).toThrow();
    }
    expect((): void =>
      checkVariables('acknowledgement', 'body', '{{subject}} {{date}} {{site}}'),
    ).not.toThrow();
  });

  it('keeps the notification enabled and in French only', (): void => {
    const notification: MailTemplate = MailTemplate.rehydrate({
      ...MailTemplate.create('n1', text, 0, now).snapshot(),
      kind: 'notification',
    });
    expect(notification.revise(text, now).snapshot().body.en).toBeNull();
    expect((): MailTemplate => notification.revise({ ...text, enabled: false }, now)).toThrow(
      expect.objectContaining({ details: ['enabled'] }),
    );
  });
});

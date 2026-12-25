import type { AdminMailTemplate } from '@internal/contact-web-data-access/lib/models/admin-mail/admin-mail-template.interface';
import type { ReplyVariables } from '@internal/contact-web-data-access/lib/models/admin-reply/reply-variables.interface';
import {
  fillMailTemplate,
  toReplyDraft,
} from '@internal/contact-web-data-access/lib/utils/mail-template/mail-template.utils';

/**
 * Constant variables
 *
 * @description
 * Values of a message without a company, whose name looks like a variable.
 *
 * @type {ReplyVariables}
 */
const variables: ReplyVariables = {
  name: '{{subject}}',
  company: '',
  subject: 'Une offre de poste',
  date: '2 novembre 2026',
};

describe('fillMailTemplate', (): void => {
  it('replaces in one pass and drops a line whose variables are all empty', (): void => {
    expect(
      fillMailTemplate(
        'Bonjour {{ name }},\nSociété : {{company}}\n\n{{date}} {{company}}',
        variables,
      ),
    ).toBe('Bonjour {{subject}},\n\n2 novembre 2026 ');
  });

  it('never reads an inherited property', (): void => {
    expect(fillMailTemplate('a {{constructor}} b {{name}}', { ...variables, name: 'x' })).toBe(
      'a  b x',
    );
  });
});

describe('toReplyDraft', (): void => {
  const template: AdminMailTemplate = {
    id: 't1',
    kind: 'reply',
    name: 'Relance',
    enabled: true,
    subject: { fr: 'Re: {{subject}}', en: null },
    body: { fr: 'Bonjour', en: 'Hello' },
    builtIn: false,
    variables: ['name', 'company', 'subject', 'date'],
    updatedAt: null,
    version: 1,
  };

  it('takes the language of the message, or French when it has no text', (): void => {
    expect(toReplyDraft(template, 'en', variables)).toEqual({
      subject: 'Re: Une offre de poste',
      body: 'Hello',
    });
    expect(toReplyDraft(template, 'fr', variables).body).toBe('Bonjour');
  });
});

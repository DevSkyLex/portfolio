import type {
  AdminMailSettings,
  AdminMailTemplate,
  AdminMessage,
  AdminReply,
  ReplyVariables,
} from '@vfortin/contact-web-data-access';

/**
 * Constant VISITOR
 *
 * @description
 * Message already read, at version 2, that nobody has answered.
 */
export const VISITOR: AdminMessage = {
  id: 'm1',
  name: 'Camille Martin',
  company: 'Atelier Nord',
  email: 'camille@exemple.test',
  subject: 'project',
  message: 'Bonjour,\nnous refaisons notre site.',
  locale: 'fr',
  status: 'read',
  receivedAt: '2026-11-02T10:00:00.000Z',
  purgeAt: '2029-11-02T10:00:00.000Z',
  answeredAt: null,
  version: 2,
};

/**
 * Constant VALUES
 *
 * @description
 * Values that fill a template for the message of `VISITOR`.
 */
export const VALUES: ReplyVariables = {
  name: 'Camille Martin',
  company: 'Atelier Nord',
  subject: 'Un projet à construire',
  date: '2 novembre 2026',
};

/**
 * Constant MAILBOXES
 *
 * @description
 * Addresses of the mails.
 */
export const MAILBOXES: AdminMailSettings = {
  transport: 'smtp',
  from: 'Portfolio <bonjour@exemple.test>',
  replyTo: 'boite@exemple.test',
  notifyTo: 'boite@exemple.test',
  acknowledgement: false,
};

/**
 * Function template
 *
 * @description
 * Reply template in both languages, whose text names the visitor.
 *
 * @param {string} id - Identifier.
 * @param {string} name - Name in the choice.
 * @param {Partial<AdminMailTemplate>} [overrides] - Changed fields.
 *
 * @returns {AdminMailTemplate} Template.
 */
export const template = (
  id: string,
  name: string,
  overrides: Partial<AdminMailTemplate> = {},
): AdminMailTemplate => ({
  id,
  kind: 'reply',
  name,
  enabled: true,
  subject: { fr: 'Re: {{subject}}', en: 'Re: {{subject}}' },
  body: {
    fr: `Bonjour {{name}},\n\n${name}.`,
    en: `Hello {{name}},\n\n${name}, in English.`,
  },
  builtIn: true,
  variables: ['name', 'company', 'subject', 'date'],
  updatedAt: null,
  version: 1,
  ...overrides,
});

/**
 * Function adminReply
 *
 * @description
 * Reply of the administrator, written on 3 November 2026 and sent unless told otherwise.
 *
 * @param {string} id - Identifier.
 * @param {Partial<AdminReply>} [overrides] - Changed fields.
 *
 * @returns {AdminReply} Reply.
 */
export const adminReply = (id: string, overrides: Partial<AdminReply> = {}): AdminReply => ({
  id,
  subject: 'Re: Un projet à construire',
  body: 'Bonjour,\nparlons-en.',
  createdAt: '2026-11-03T10:00:00.000Z',
  status: 'sent',
  sentAt: '2026-11-03T10:00:20.000Z',
  failure: null,
  ...overrides,
});

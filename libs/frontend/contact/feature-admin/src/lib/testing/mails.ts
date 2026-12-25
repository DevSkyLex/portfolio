import type {
  AdminMailSettings,
  AdminMailTemplate,
  RenderedMail,
} from '@vfortin/contact-web-data-access';

/**
 * Constant DELIVERY
 *
 * @description
 * How the mails leave: another mailbox for the answers than for the notifications.
 */
export const DELIVERY: AdminMailSettings = {
  transport: 'smtp',
  from: 'Portfolio <bonjour@exemple.test>',
  replyTo: 'reponses@exemple.test',
  notifyTo: 'boite@exemple.test',
  acknowledgement: false,
};

/**
 * Constant NOTIFICATION
 *
 * @description
 * Shipped notification, that only has a French text.
 */
export const NOTIFICATION: AdminMailTemplate = {
  id: 'notification',
  kind: 'notification',
  name: 'Notification d’un message',
  enabled: true,
  subject: { fr: 'Message de {{name}}', en: null },
  body: { fr: '{{name}} a écrit.\n\n{{message}}', en: null },
  builtIn: true,
  variables: ['name', 'company', 'email', 'subject', 'message', 'date', 'locale'],
  updatedAt: null,
  version: 0,
};

/**
 * Constant ACKNOWLEDGEMENT
 *
 * @description
 * Shipped acknowledgement, off.
 */
export const ACKNOWLEDGEMENT: AdminMailTemplate = {
  id: 'acknowledgement',
  kind: 'acknowledgement',
  name: 'Accusé de réception automatique',
  enabled: false,
  subject: { fr: 'Votre message est arrivé', en: 'Your message has arrived' },
  body: { fr: 'Bonjour,\n\nReçu le {{date}}.', en: 'Hello,\n\nReceived on {{date}}.' },
  builtIn: true,
  variables: ['subject', 'date', 'site'],
  updatedAt: null,
  version: 0,
};

/**
 * Constant SHIPPED_REPLY
 *
 * @description
 * Shipped reply template that the owner changed: it is at version 3 and can go back to its first text.
 */
export const SHIPPED_REPLY: AdminMailTemplate = {
  id: 'shipped',
  kind: 'reply',
  name: 'Décliner',
  enabled: true,
  subject: { fr: 'Re: {{subject}}', en: 'Re: {{subject}}' },
  body: {
    fr: 'Bonjour {{name}},\n\nJe ne peux pas donner suite.',
    en: 'Hello {{name}},\n\nI cannot take this on.',
  },
  builtIn: true,
  variables: ['name', 'company', 'subject', 'date'],
  updatedAt: '2026-11-02T10:00:00.000Z',
  version: 3,
};

/**
 * Constant ADDED_REPLY
 *
 * @description
 * Reply template that the owner created, no longer offered.
 */
export const ADDED_REPLY: AdminMailTemplate = {
  ...SHIPPED_REPLY,
  id: 'added',
  name: 'Demande de devis',
  enabled: false,
  body: { fr: 'Voici mon tarif.', en: 'Here are my rates.' },
  builtIn: false,
  version: 1,
};

/**
 * Function rendered
 *
 * @description
 * Mail laid out by the service: both colour schemes in its style sheet, a link, and the plain text with its footer.
 *
 * @param {string} subject - Subject without variables.
 * @param {string} message - Message without variables.
 *
 * @returns {RenderedMail} Rendering.
 */
export const rendered = (subject: string, message: string): RenderedMail => ({
  subject,
  html:
    '<!doctype html><html><head><meta name="color-scheme" content="light dark">' +
    '<style>:root{color-scheme:light dark}@media (prefers-color-scheme:dark){.page{background:#090909}}</style>' +
    `</head><body class="page"><p>${message}</p><a class="ink" href="https://exemple.test">exemple.test</a></body></html>`,
  text: `${message}\n\n-- \nPortfolio\nhttps://exemple.test\n`,
});

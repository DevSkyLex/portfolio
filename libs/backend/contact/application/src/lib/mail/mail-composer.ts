import type {
  ContactLocale,
  ContactMessageProps,
  ContactReplyProps,
  ContactSubject,
  LocalizedMailText,
  MailContent,
  MailTemplate,
  MailTemplateKind,
  MailTemplateProps,
} from '@vfortin/contact-domain';
import {
  fillTemplate,
  renderMail,
  type MailValues,
  type RenderedMail,
} from '@internal/contact-application/lib/mail/mail-renderer';
import { SITE_NAME, type MailSettings } from '@internal/contact-application/lib/mail/mail-settings';

/**
 * Constant SUBJECTS
 * @readonly
 *
 * @description
 * Subject of a message as the contact form shows it.
 *
 * @type {Readonly<Record<ContactLocale, Readonly<Record<ContactSubject, string>>>>}
 */
const SUBJECTS: Readonly<Record<ContactLocale, Readonly<Record<ContactSubject, string>>>> = {
  fr: {
    project: 'Un projet à construire',
    job: 'Une offre de poste',
    other: 'Autre chose',
  },
  en: { project: 'A project to build', job: 'A job offer', other: 'Something else' },
};

/**
 * Constant LANGUAGES
 * @readonly
 *
 * @description
 * Language of a message, named for the owner.
 *
 * @type {Readonly<Record<ContactLocale, string>>}
 */
const LANGUAGES: Readonly<Record<ContactLocale, string>> = { fr: 'français', en: 'anglais' };

/**
 * Constant NOTICES
 * @readonly
 *
 * @description
 * Footer of the acknowledgement, for a reader who did not write the message.
 *
 * @type {Readonly<Record<ContactLocale, string>>}
 */
const NOTICES: Readonly<Record<ContactLocale, string>> = {
  fr: 'Vous recevez cet e-mail parce que cette adresse a été saisie dans le formulaire de contact du site. Si ce n’était pas vous, vous pouvez l’ignorer.',
  en: 'You receive this e-mail because this address was entered in the contact form of the site. If it was not you, you can ignore it.',
};

/**
 * Constant SAMPLE
 * @readonly
 *
 * @description
 * Fictional message whose values fill the previews and the test mails.
 *
 * @type {Omit<ContactMessageProps, 'locale'>}
 */
const SAMPLE: Omit<ContactMessageProps, 'locale'> = {
  id: 'sample',
  name: 'Camille Martin',
  company: 'Atelier Nord',
  email: 'camille.martin@exemple.test',
  subject: 'project',
  body: 'Bonjour,\n\nNous cherchons à refaire le site de notre atelier. Seriez-vous disponible pour en parler ?',
  status: 'received',
  receivedAt: new Date('2026-11-02T10:00:00Z'),
  purgeAt: new Date('2029-11-02T10:00:00Z'),
  answeredAt: null,
  version: 1,
};

/**
 * Interface MailPreviewRequest
 * @interface MailPreviewRequest
 *
 * @description
 * Text being edited, to show or to test before it is saved.
 */
export interface MailPreviewRequest {
  // #region Properties
  /**
   * Property kind
   * @readonly
   *
   * @description
   * Use of the text, which decides its variables and its footer.
   *
   * @type {MailTemplateKind}
   */
  readonly kind: MailTemplateKind;

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Language of the text; the notification is always in French.
   *
   * @type {ContactLocale}
   */
  readonly locale: ContactLocale;

  /**
   * Property subject
   * @readonly
   *
   * @description
   * Subject with variables.
   *
   * @type {string}
   */
  readonly subject: string;

  /**
   * Property body
   * @readonly
   *
   * @description
   * Text with variables.
   *
   * @type {string}
   */
  readonly body: string;
  // #endregion
}

/**
 * Function formatDate
 *
 * @description
 * Writes the day of a message in full, in the time zone of the owner.
 * @param {Date} date - Instant to write.
 * @param {ContactLocale} locale - Language of the mail.
 * @param {boolean} time - Whether to add the time.
 * @returns {string} Localized date.
 */
function formatDate(date: Date, locale: ContactLocale, time: boolean): string {
  return new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-GB', {
    dateStyle: 'long',
    ...(time ? { timeStyle: 'short' as const } : {}),
    timeZone: 'Europe/Paris',
  }).format(date);
}

/**
 * Type ReplyValues
 * @type ReplyValues
 *
 * @description
 * Text of the variables of a reply template.
 */
export type ReplyValues = Readonly<Record<'name' | 'company' | 'subject' | 'date', string>>;

/**
 * Function replyValues
 *
 * @description
 * Gives the text of the variables of a reply template for one message, in its language.
 * @param {ContactMessageProps} message - Message to answer.
 * @returns {ReplyValues} Text of each variable.
 */
export function replyValues(message: ContactMessageProps): ReplyValues {
  return {
    name: message.name,
    company: message.company ?? '',
    subject: SUBJECTS[message.locale][message.subject],
    date: formatDate(message.receivedAt, message.locale, false),
  };
}

/**
 * Function mailValues
 *
 * @description
 * Gives the text of the variables of a kind for one message. The acknowledgement gets nothing the visitor typed.
 * @param {MailTemplateKind} kind - Use of the template.
 * @param {ContactMessageProps} message - Message the mail is about.
 * @param {string} siteUrl - Public origin of the site.
 * @returns {MailValues} Text of each variable of the kind.
 */
function mailValues(
  kind: MailTemplateKind,
  message: ContactMessageProps,
  siteUrl: string,
): MailValues {
  const values: ReplyValues = replyValues(message);
  switch (kind) {
    case 'reply':
      return values;
    case 'acknowledgement':
      return { subject: values.subject, date: values.date, site: new URL(siteUrl).host };
    case 'notification':
      return {
        ...values,
        subject: SUBJECTS.fr[message.subject],
        date: formatDate(message.receivedAt, 'fr', true),
        email: message.email,
        message: message.body,
        locale: LANGUAGES[message.locale],
      };
  }
}

/**
 * Function renderKind
 *
 * @description
 * Fills and lays out a text of a kind for one message. A subject whose variables are all empty becomes the
 * subject of the message: a transport can refuse a mail without one.
 * @param {MailPreviewRequest} text - Text with variables.
 * @param {ContactMessageProps} message - Message the mail is about.
 * @param {MailSettings} settings - Address of the site.
 * @returns {RenderedMail} Subject and both bodies.
 */
function renderKind(
  text: MailPreviewRequest,
  message: ContactMessageProps,
  settings: MailSettings,
): RenderedMail {
  const values: MailValues = mailValues(text.kind, message, settings.siteUrl);
  return renderMail({
    locale: text.locale,
    subject: fillTemplate(text.subject, values).trim() || (values['subject'] ?? ''),
    body: fillTemplate(text.body, values),
    siteUrl: settings.siteUrl,
    notice: text.kind === 'acknowledgement' ? NOTICES[text.locale] : null,
  });
}

/**
 * Function localizedText
 *
 * @description
 * Reads a text of a template in the language of the mail; only the notification has a single language.
 * @param {LocalizedMailText} text - Subject or body.
 * @param {ContactLocale} locale - Language of the mail.
 * @returns {string} Text to fill.
 */
function localizedText(text: LocalizedMailText, locale: ContactLocale): string {
  return text[locale] ?? text.fr;
}

/**
 * Function composeNotification
 *
 * @description
 * Writes the mail that tells the owner about a message; answering it writes to the visitor.
 * @param {ContactMessageProps} message - Received message.
 * @param {MailTemplate} template - Notification template.
 * @param {MailSettings} settings - Addresses of the mails.
 * @returns {MailContent} Mail to the owner.
 */
export function composeNotification(
  message: ContactMessageProps,
  template: MailTemplate,
  settings: MailSettings,
): MailContent {
  const { kind, subject, body }: MailTemplateProps = template.snapshot();
  return {
    to: { name: '', email: settings.notifyTo },
    replyTo: { name: message.name, email: message.email },
    ...renderKind({ kind, locale: 'fr', subject: subject.fr, body: body.fr }, message, settings),
    headers: { 'Auto-Submitted': 'auto-generated' },
    thread: [],
  };
}

/**
 * Function composeAcknowledgement
 *
 * @description
 * Writes the automatic mail to the address of a message. The recipient has no display name, since the name
 * was typed by someone who may not own the address.
 * @param {ContactMessageProps} message - Received message.
 * @param {MailTemplate} template - Acknowledgement template.
 * @param {MailSettings} settings - Addresses of the mails.
 * @returns {MailContent} Mail to the address of the message.
 */
export function composeAcknowledgement(
  message: ContactMessageProps,
  template: MailTemplate,
  settings: MailSettings,
): MailContent {
  const { kind, subject, body }: MailTemplateProps = template.snapshot();
  const { locale } = message;
  return {
    to: { name: '', email: message.email },
    replyTo: { name: SITE_NAME, email: settings.replyTo },
    ...renderKind(
      {
        kind,
        locale,
        subject: localizedText(subject, locale),
        body: localizedText(body, locale),
      },
      message,
      settings,
    ),
    headers: { 'Auto-Submitted': 'auto-replied' },
    thread: [],
  };
}

/**
 * Function composeReply
 *
 * @description
 * Writes a reply of the owner. Its text is final: braces in it are not variables.
 * @param {ContactMessageProps} message - Answered message, whose stored address is the only recipient.
 * @param {ContactReplyProps} reply - Text of the owner.
 * @param {readonly string[]} thread - Keys of the earlier mails of the conversation.
 * @param {MailSettings} settings - Addresses of the mails.
 * @returns {MailContent} Mail to the author of the message.
 */
export function composeReply(
  message: ContactMessageProps,
  reply: ContactReplyProps,
  thread: readonly string[],
  settings: MailSettings,
): MailContent {
  return {
    to: { name: message.name, email: message.email },
    replyTo: { name: SITE_NAME, email: settings.replyTo },
    ...renderMail({
      locale: message.locale,
      subject: reply.subject,
      body: reply.body,
      siteUrl: settings.siteUrl,
      notice: null,
    }),
    headers: {},
    thread,
  };
}

/**
 * Function composeSample
 *
 * @description
 * Renders a text with the values of a fictional message.
 * @param {MailPreviewRequest} request - Text being edited.
 * @param {MailSettings} settings - Address of the site.
 * @returns {RenderedMail} Subject and both bodies.
 */
export function composeSample(request: MailPreviewRequest, settings: MailSettings): RenderedMail {
  const locale: ContactLocale = request.kind === 'notification' ? 'fr' : request.locale;
  return renderKind({ ...request, locale }, { ...SAMPLE, locale }, settings);
}

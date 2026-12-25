import type { MailTemplateKind } from '@vfortin/contact-web-data-access';

/**
 * Constant AUTOMATIC_MAIL_NAMES
 *
 * @description
 * Names of the mails that the site sends by itself, in the language of the administration. A reply template has
 * the name that the owner gave it.
 *
 * @type {Readonly<Record<Exclude<MailTemplateKind, 'reply'>, string>>}
 */
export const AUTOMATIC_MAIL_NAMES: Readonly<Record<Exclude<MailTemplateKind, 'reply'>, string>> = {
  notification: $localize`:@@admin.mails.kind.notification:Notification`,
  acknowledgement: $localize`:@@admin.mails.kind.acknowledgement:Accusé de réception`,
};

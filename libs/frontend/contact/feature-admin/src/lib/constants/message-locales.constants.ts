import type { AdminMessage } from '@vfortin/contact-web-data-access';

/**
 * Constant MESSAGE_LOCALES
 *
 * @description
 * Sentence naming the site language the sender wrote from, in the admin's language, one of the details
 * under a message in the reading pane.
 *
 * @type {Readonly<Record<AdminMessage['locale'], string>>}
 */
export const MESSAGE_LOCALES: Readonly<Record<AdminMessage['locale'], string>> = {
  fr: $localize`:@@admin.inbox.detail.locale.fr:Écrit en français.`,
  en: $localize`:@@admin.inbox.detail.locale.en:Écrit en anglais.`,
};

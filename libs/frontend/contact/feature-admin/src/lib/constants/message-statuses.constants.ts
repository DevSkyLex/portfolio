import type { AdminMessageStatus } from '@vfortin/contact-web-data-access';

/**
 * Constant MESSAGE_STATUSES
 *
 * @description
 * Sentence for each message status, the first of the details under a message in the reading pane.
 *
 * @type {Readonly<Record<AdminMessageStatus, string>>}
 */
export const MESSAGE_STATUSES: Readonly<Record<AdminMessageStatus, string>> = {
  received: $localize`:@@admin.inbox.detail.status.received:Message non lu.`,
  read: $localize`:@@admin.inbox.detail.status.read:Message lu.`,
  archived: $localize`:@@admin.inbox.detail.status.archived:Message archivé.`,
};

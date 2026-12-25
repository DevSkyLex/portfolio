import type { AdminReply } from '@vfortin/contact-web-data-access';
import type { BadgeVariant } from '@vfortin/ui';

/**
 * Constant REPLY_STATUSES
 *
 * @description
 * Word and colour of the dot for the state of a reply (D37).
 *
 * @type {Readonly<Record<AdminReply['status'], { readonly label: string; readonly variant: BadgeVariant }>>}
 */
export const REPLY_STATUSES: Readonly<
  Record<AdminReply['status'], { readonly label: string; readonly variant: BadgeVariant }>
> = {
  queued: {
    label: $localize`:@@admin.inbox.replies.status.queued:Envoi en cours`,
    variant: 'default',
  },
  sent: { label: $localize`:@@admin.inbox.replies.status.sent:Envoyée`, variant: 'success' },
  failed: { label: $localize`:@@admin.inbox.replies.status.failed:Échec`, variant: 'danger' },
};

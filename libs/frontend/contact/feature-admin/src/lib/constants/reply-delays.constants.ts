import type { AdminReply } from '@vfortin/contact-web-data-access';

/**
 * Constant REPLY_DELAYS
 *
 * @description
 * Why a reply is still on its way after a first attempt. The service tries again by itself: there is nothing to do.
 *
 * @type {Readonly<Record<NonNullable<AdminReply['failure']>, string>>}
 */
export const REPLY_DELAYS: Readonly<Record<NonNullable<AdminReply['failure']>, string>> = {
  unreachable: $localize`:@@admin.inbox.replies.delay.unreachable:Le serveur d’envoi n’a pas répondu, ou il a refusé la connexion. Un nouvel essai est prévu.`,
  rejected: $localize`:@@admin.inbox.replies.delay.rejected:Le serveur d’envoi a refusé cette réponse. Un nouvel essai est prévu.`,
  quota: $localize`:@@admin.inbox.replies.delay.quota:La limite d’envoi est atteinte. La réponse partira dès que possible.`,
  uncertain: $localize`:@@admin.inbox.replies.delay.uncertain:L’envoi a été interrompu. Un nouvel essai est prévu.`,
};

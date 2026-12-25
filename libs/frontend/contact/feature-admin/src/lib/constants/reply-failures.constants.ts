import type { AdminReply } from '@vfortin/contact-web-data-access';

/**
 * Constant REPLY_FAILURES
 *
 * @description
 * Why a failed reply did not leave, in words: the service has stopped trying and waits for the administrator.
 *
 * @type {Readonly<Record<NonNullable<AdminReply['failure']>, string>>}
 */
export const REPLY_FAILURES: Readonly<Record<NonNullable<AdminReply['failure']>, string>> = {
  unreachable: $localize`:@@admin.inbox.replies.failure.unreachable:Le serveur d’envoi n’a pas répondu, ou il a refusé la connexion, malgré plusieurs essais.`,
  rejected: $localize`:@@admin.inbox.replies.failure.rejected:Le serveur d’envoi a refusé cette réponse. L’adresse du visiteur ou le réglage de l’envoi est en cause.`,
  quota: $localize`:@@admin.inbox.replies.failure.quota:La limite d’envoi est atteinte.`,
  uncertain: $localize`:@@admin.inbox.replies.failure.uncertain:L’envoi a été interrompu\u00a0: cette réponse est peut-être déjà arrivée.`,
};

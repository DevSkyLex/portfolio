import type { AdminReply } from '@vfortin/contact-web-data-access';

/**
 * Constant TEST_FAILURES
 *
 * @description
 * What to check after a test mail that did not leave, by the failure that the service names: the way out is
 * set on the server.
 *
 * @type {Readonly<Partial<Record<string, string>>>}
 */
export const TEST_FAILURES: Readonly<Partial<Record<string, string>>> = {
  unreachable: $localize`:@@admin.mails.toast.test.unreachable:Le service d’envoi n’a pas répondu, ou il a refusé la connexion. Vérifiez ses réglages sur le serveur.`,
  rejected: $localize`:@@admin.mails.toast.test.rejected:Le service d’envoi l’a refusé. Vérifiez l’expéditeur, son domaine et la clé sur le serveur.`,
  quota: $localize`:@@admin.mails.toast.test.quota:La limite d’envoi du service est atteinte.`,
  uncertain: $localize`:@@admin.mails.toast.test.uncertain:L’envoi a été interrompu\u00a0: le mail est peut-être arrivé.`,
} satisfies Record<NonNullable<AdminReply['failure']>, string>;

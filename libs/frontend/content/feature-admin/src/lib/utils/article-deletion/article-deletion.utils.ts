import type { AdminProject } from '@vfortin/content-web-data-access/admin';
import type { ConfirmDialogOptions } from '@vfortin/ui';

/**
 * Function deletionConfirmation
 *
 * @description
 * Question asked before a draft is deleted, from the list as from the editor.
 *
 * @param {AdminProject} project - Draft to delete.
 *
 * @returns {ConfirmDialogOptions} Texts and tone of the confirmation; the catalogue's « Annuler » cancels.
 */
export function deletionConfirmation(project: AdminProject): ConfirmDialogOptions {
  return {
    title: $localize`:@@admin.articles.delete.confirmTitle:Supprimer «\u00a0${project.title.fr}:title:\u00a0»\u00a0?`,
    description: $localize`:@@admin.articles.delete.consequence:Le brouillon et ses textes seront effacés. Cette action est définitive.`,
    confirmLabel: $localize`:@@admin.articles.delete.confirmLabel:Supprimer`,
    tone: 'danger',
  };
}

/**
 * Function deletedMessage
 *
 * @description
 * Result of a deletion, for its toast.
 *
 * @param {AdminProject} project - Deleted draft.
 *
 * @returns {string} Localized sentence naming the draft.
 */
export function deletedMessage(project: AdminProject): string {
  return $localize`:@@admin.articles.toast.deleted:«\u00a0${project.title.fr}:title:\u00a0» supprimé.`;
}

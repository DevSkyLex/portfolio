import { publication } from '@internal/content-web-feature-admin/lib/testing/publications';
import {
  deletedMessage,
  deletionConfirmation,
} from '@internal/content-web-feature-admin/lib/utils/article-deletion/article-deletion.utils';

describe('article deletion', (): void => {
  it('names the draft, says that the deletion is final and warns by its tone', (): void => {
    expect(deletionConfirmation(publication('a', { status: 'draft' }))).toEqual({
      title: 'Supprimer «\u00a0Titre a\u00a0»\u00a0?',
      description: 'Le brouillon et ses textes seront effacés. Cette action est définitive.',
      confirmLabel: 'Supprimer',
      tone: 'danger',
    });
    expect(deletedMessage(publication('a'))).toBe('«\u00a0Titre a\u00a0» supprimé.');
  });
});

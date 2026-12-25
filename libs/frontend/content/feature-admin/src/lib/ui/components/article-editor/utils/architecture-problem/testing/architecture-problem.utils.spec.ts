import type { ArchitectureError } from '@vfortin/content-web-data-access/admin';
import { describe, expect, it } from 'vitest';
import { architectureProblem } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/architecture-problem/architecture-problem.utils';

const say = (error: Omit<ArchitectureError, 'line'>): string =>
  architectureProblem({ line: 4, ...error }).text.replaceAll('\u00a0', ' ');

describe('architectureProblem', (): void => {
  it('keeps the line and says what to do', (): void => {
    expect(architectureProblem({ line: 4, code: 'missing-label', name: 'api' })).toMatchObject({
      line: 4,
      detail: null,
    });
    expect(say({ code: 'missing-label', name: 'api' })).toBe(
      'Il manque le texte de « api » : écrivez-le après le deux-points.',
    );
    expect(say({ code: 'too-many-nodes', max: 40 })).toBe(
      'Le schéma dépasse 40 éléments : faites-en deux.',
    );
  });

  it('tells a name that is too long from one that is not a name', (): void => {
    const long: string = 'service_de_notification_des_abonnes_de_la_revue';
    expect(say({ code: 'invalid-name', name: 'été' })).toBe(
      '« été » n’est pas un nom : une lettre, puis des lettres sans accent, des chiffres, - ou _.',
    );
    expect(say({ code: 'invalid-name', name: `serveur.${long}` })).toBe(
      `Le nom « ${long} » dépasse 40 caractères : raccourcissez-le.`,
    );
  });

  it('names the values that a precision accepts', (): void => {
    expect(say({ code: 'invalid-value', name: 'shape', value: 'round' })).toBe(
      '« round » ne convient pas à « shape » : écrivez card, store ou person.',
    );
    expect(say({ code: 'invalid-value', name: 'note', value: '' })).toBe(
      'Il manque la valeur de « note » : écrivez un texte ou retirez la précision.',
    );
  });
});

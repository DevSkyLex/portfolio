import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, type FieldTree } from '@angular/forms/signals';
import type { BilingualText } from '@vfortin/content-web-data-access/admin';
import { bilingualText } from '@internal/content-web-feature-admin/lib/utils/bilingual-text/bilingual-text.utils';
import { showsTextError } from '@internal/content-web-feature-admin/lib/utils/text-errors/text-errors.utils';

/**
 * Function texts
 *
 * @description
 * A text with a French version only, whose English field is therefore wrong.
 *
 * @returns {FieldTree<BilingualText, string | number, 'writable'>} Both languages.
 */
function texts(): FieldTree<BilingualText, string | number, 'writable'> {
  return TestBed.runInInjectionContext((): FieldTree<BilingualText, string | number, 'writable'> =>
    form(signal<BilingualText>({ fr: 'Projets', en: '' }), (path): void =>
      bilingualText(path, { limit: 20, required: false, serverError: (): null => null }),
    ),
  );
}

describe('showsTextError', (): void => {
  it('waits until the owner has left the language that is wrong', (): void => {
    const fields: FieldTree<BilingualText, string | number, 'writable'> = texts();
    expect(showsTextError(fields)).toBe(false);
    // Leaving the French field says nothing of the English one.
    fields.fr().markAsTouched();
    expect(showsTextError(fields)).toBe(false);
    fields.en().markAsTouched();
    expect(showsTextError(fields)).toBe(true);
    fields.en().value.set('Projects');
    expect(showsTextError(fields)).toBe(false);
  });
});

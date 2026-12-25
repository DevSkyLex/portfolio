import type { FieldState, FieldTree } from '@angular/forms/signals';
import type { BilingualText } from '@vfortin/content-web-data-access/admin';

/**
 * Function showsTextError
 *
 * @description
 * Whether a bilingual text shows an error: one of its languages is wrong and the owner has left it. The
 * languages are read one by one, because the state of their parent mixes the visit of one with the error of
 * the other.
 *
 * @param {FieldTree<BilingualText, string | number, 'writable'>} texts - Both languages.
 *
 * @returns {boolean} Whether a message is under one of its fields.
 */
export function showsTextError(
  texts: FieldTree<BilingualText, string | number, 'writable'>,
): boolean {
  return (['fr', 'en'] as const).some((locale: 'fr' | 'en'): boolean => {
    const state: FieldState<string, string | number> = texts[locale]();
    return state.invalid() && state.touched();
  });
}

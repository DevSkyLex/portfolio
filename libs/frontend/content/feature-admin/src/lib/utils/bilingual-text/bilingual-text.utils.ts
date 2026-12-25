import { validate, type PathKind, type SchemaPathTree } from '@angular/forms/signals';
import type { BilingualText } from '@vfortin/content-web-data-access/admin';
import type { ContentLocale } from '@vfortin/ui';
import type { FieldError } from '@internal/content-web-feature-admin/lib/utils/sent-field-error/sent-field-error.utils';

/**
 * Interface BilingualTextRules
 * @interface BilingualTextRules
 *
 * @description
 * What a text written in French and in English must respect.
 */
export interface BilingualTextRules {
  // #region Properties
  /**
   * Property limit
   * @readonly
   *
   * @description
   * Most characters allowed in each language.
   *
   * @type {number}
   */
  readonly limit: number;

  /**
   * Property required
   * @readonly
   *
   * @description
   * Whether the text must exist; otherwise both languages may be empty, never only one.
   *
   * @type {boolean}
   */
  readonly required: boolean;

  /**
   * Property serverError
   * @readonly
   *
   * @description
   * Error of the service on the value last sent, from the keys of the field.
   *
   * @type {(keys: readonly (string | number)[], value: string) => FieldError | null}
   */
  readonly serverError: (keys: readonly (string | number)[], value: string) => FieldError | null;
  // #endregion
}

/**
 * Function missing
 *
 * @description
 * Message of an empty language: the text is required, or its other language is filled.
 *
 * @param {ContentLocale} locale - Empty language.
 * @param {boolean} required - Whether the text must exist.
 *
 * @returns {string} The message.
 */
function missing(locale: ContentLocale, required: boolean): string {
  if (required)
    return locale === 'fr'
      ? $localize`:@@admin.bilingualText.required.fr:Écrivez le texte français.`
      : $localize`:@@admin.bilingualText.required.en:Écrivez le texte anglais.`;
  return locale === 'fr'
    ? $localize`:@@admin.bilingualText.incomplete.fr:Ajoutez la version française, ou videz l’anglais.`
    : $localize`:@@admin.bilingualText.incomplete.en:Ajoutez la version anglaise, ou videz le français.`;
}

/**
 * Function bilingualText
 *
 * @description
 * Rules of a text held in both languages, for the schema of a form: present when it is required, never in
 * one language only, within its limit, and free of the error the service returned on it.
 *
 * @param {SchemaPathTree<BilingualText, PathKind>} path - Path of the text in the form.
 * @param {BilingualTextRules} rules - What it must respect.
 *
 * @returns {void}
 */
export function bilingualText(
  path: SchemaPathTree<BilingualText, PathKind>,
  rules: BilingualTextRules,
): void {
  for (const locale of ['fr', 'en'] as const) {
    validate(path[locale], ({ value, valueOf, pathKeys }): FieldError | null => {
      const text: string = value().trim();
      const other: string = valueOf(path[locale === 'fr' ? 'en' : 'fr']).trim();
      if (text === '' && (rules.required || other !== ''))
        return { kind: 'required', message: missing(locale, rules.required) };
      if (text.length > rules.limit)
        return {
          kind: 'maxLength',
          message: $localize`:@@admin.bilingualText.maxLength:${rules.limit}:max: caractères maximum.`,
        };
      return rules.serverError(pathKeys(), value());
    });
  }
}

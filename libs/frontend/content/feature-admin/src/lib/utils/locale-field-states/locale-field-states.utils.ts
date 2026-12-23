import type { ContentLocale } from '@internal/content-web-feature-admin/lib/models/content-locale/content-locale.type';
import type { LocaleFieldReading } from '@internal/content-web-feature-admin/lib/models/locale-field-reading/locale-field-reading.interface';
import type { LocaleFieldState } from '@internal/content-web-feature-admin/lib/models/locale-field-state/locale-field-state.type';

/**
 * Function localeFieldStates
 *
 * @description
 * States of both languages of a bilingual field for its `content-locale-switch`: a shown error first,
 * then a missing text. An optional field empty in both languages reports nothing: it only misses a
 * translation once one language is written.
 *
 * @param {(locale: ContentLocale) => LocaleFieldReading} read - Reads one language of the field.
 * @param {boolean} required - Whether the form requires the field.
 *
 * @returns {Readonly<Record<ContentLocale, LocaleFieldState>>} State of each language.
 */
export function localeFieldStates(
  read: (locale: ContentLocale) => LocaleFieldReading,
  required: boolean = true,
): Readonly<Record<ContentLocale, LocaleFieldState>> {
  const fr: LocaleFieldReading = read('fr');
  const en: LocaleFieldReading = read('en');
  const untouched: boolean = !required && fr.empty && en.empty;
  const state = ({ error, empty }: LocaleFieldReading): LocaleFieldState =>
    error ? 'error' : empty && !untouched ? 'empty' : 'filled';
  return { fr: state(fr), en: state(en) };
}

import type { ContentLocale } from '@internal/content-web-feature-admin/lib/models/content-locale/content-locale.type';

/**
 * Function localizedFieldName
 *
 * @description
 * Accessible name of one language's control of a bilingual field: its label and the language it
 * shows (« Titre en anglais »), which the toggle of its label row names visually.
 *
 * @param {string} label - Label of the field.
 * @param {ContentLocale} locale - Language of the control.
 *
 * @returns {string} The name.
 */
export function localizedFieldName(label: string, locale: ContentLocale): string {
  return locale === 'fr'
    ? $localize`:@@admin.project.form.inFrench:${label}:field: en français`
    : $localize`:@@admin.project.form.inEnglish:${label}:field: en anglais`;
}

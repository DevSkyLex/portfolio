/**
 * Type LocaleFieldState
 *
 * @description
 * State of one language of a bilingual field, shown on its switch: nothing to report (written, or
 * left empty in both languages when the field is optional), a missing text, or an error the form shows.
 */
export type LocaleFieldState = 'filled' | 'empty' | 'error';

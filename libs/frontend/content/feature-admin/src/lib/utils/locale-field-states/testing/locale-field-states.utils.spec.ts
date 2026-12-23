import type { ContentLocale } from '@internal/content-web-feature-admin/lib/models/content-locale/content-locale.type';
import type { LocaleFieldReading } from '@internal/content-web-feature-admin/lib/models/locale-field-reading/locale-field-reading.interface';
import { localeFieldStates } from '@internal/content-web-feature-admin/lib/utils/locale-field-states/locale-field-states.utils';

/**
 * Function reading
 *
 * @description
 * Reader of a field from its two texts and the languages in error.
 *
 * @param {Readonly<Record<ContentLocale, string>>} texts - Text per language.
 * @param {readonly ContentLocale[]} errors - Languages in error.
 *
 * @returns {(locale: ContentLocale) => LocaleFieldReading} Reader.
 */
const reading =
  (
    texts: Readonly<Record<ContentLocale, string>>,
    errors: readonly ContentLocale[] = [],
  ): ((locale: ContentLocale) => LocaleFieldReading) =>
  (locale: ContentLocale): LocaleFieldReading => ({
    error: errors.includes(locale),
    empty: texts[locale] === '',
  });

describe('localeFieldStates', (): void => {
  it('reports nothing on a field written in both languages', (): void => {
    expect(localeFieldStates(reading({ fr: 'Titre', en: 'Title' }))).toEqual({
      fr: 'filled',
      en: 'filled',
    });
  });

  it('marks the missing translation, whether the field is required or not', (): void => {
    const read: (locale: ContentLocale) => LocaleFieldReading = reading({ fr: 'Titre', en: '' });
    expect(localeFieldStates(read)).toEqual({ fr: 'filled', en: 'empty' });
    expect(localeFieldStates(read, false)).toEqual({ fr: 'filled', en: 'empty' });
  });

  it('marks both languages of an empty required field and neither of an empty optional one', (): void => {
    const read: (locale: ContentLocale) => LocaleFieldReading = reading({ fr: '', en: '' });
    expect(localeFieldStates(read)).toEqual({ fr: 'empty', en: 'empty' });
    expect(localeFieldStates(read, false)).toEqual({ fr: 'filled', en: 'filled' });
  });

  it('puts a shown error before a missing text', (): void => {
    expect(localeFieldStates(reading({ fr: '', en: '' }, ['en']), false)).toEqual({
      fr: 'filled',
      en: 'error',
    });
    expect(localeFieldStates(reading({ fr: '', en: 'Title' }, ['fr']))).toEqual({
      fr: 'error',
      en: 'filled',
    });
  });
});

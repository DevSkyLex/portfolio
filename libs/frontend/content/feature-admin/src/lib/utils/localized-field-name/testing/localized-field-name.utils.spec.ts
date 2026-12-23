import { localizedFieldName } from '@internal/content-web-feature-admin/lib/utils/localized-field-name/localized-field-name.utils';

describe('localizedFieldName', (): void => {
  it('names the language after the label', (): void => {
    expect(localizedFieldName('Titre', 'fr')).toBe('Titre en français');
    expect(localizedFieldName('Titre', 'en')).toBe('Titre en anglais');
  });
});

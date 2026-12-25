import {
  sentFieldError,
  type ServerFieldError,
} from '@internal/content-web-feature-admin/lib/utils/sent-field-error/sent-field-error.utils';

describe('sentFieldError', (): void => {
  const sent: unknown = {
    copy: { 'hero.titleFirst': { fr: 'Trop long', en: '' } },
    groups: [{ domain: { fr: 'Web' } }],
  };
  const errors: readonly ServerFieldError[] = [
    { field: 'copy.hero.titleFirst.fr', message: 'Vingt-quatre caractères maximum.' },
    { field: 'groups.0.domain.fr', message: 'Déjà pris.' },
  ];

  it('finds the error of a field, a key with a dot and a row included', (): void => {
    expect(
      sentFieldError(['copy', 'hero.titleFirst', 'fr'], 'Trop long', sent, errors)?.message,
    ).toBe('Vingt-quatre caractères maximum.');
    expect(sentFieldError(['groups', '0', 'domain', 'fr'], 'Web', sent, errors)).toEqual({
      kind: 'server',
      message: 'Déjà pris.',
    });
  });

  it('forgets it once the value changes, and before any save', (): void => {
    expect(sentFieldError(['copy', 'hero.titleFirst', 'fr'], 'Court', sent, errors)).toBeNull();
    expect(sentFieldError(['copy', 'hero.titleFirst', 'fr'], 'Trop long', null, errors)).toBeNull();
    expect(sentFieldError(['copy', 'hero.titleFirst', 'en'], '', sent, errors)).toBeNull();
  });
});

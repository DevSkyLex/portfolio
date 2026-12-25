import { InvalidValueError } from '@internal/content-domain/lib/errors/domain-error';
import {
  SITE_COPY_LIMITS,
  SITE_SECTION_KEYS,
  SiteSettings,
  type SiteSection,
  type SiteSettingsDraft,
  type SiteSettingsProps,
} from '@internal/content-domain/lib/site-settings/site-settings';

/**
 * Constant IMAGE
 *
 * @description
 * Identifier of a stored image.
 */
const IMAGE: string = '8c9d0e1f-2a3b-4c5d-8e6f-7a8b9c0d1e2f';

/**
 * Constant CV
 *
 * @description
 * Identifier of a stored CV document.
 */
const CV: string = '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d';

/**
 * Function draft
 *
 * @description
 * Settings never written, with some fields replaced.
 *
 * @param {Partial<SiteSettingsDraft>} override - Replaced fields.
 * @returns {SiteSettingsDraft & { readonly version: number }} Draft at version 1.
 */
function draft(
  override: Partial<SiteSettingsDraft> = {},
): SiteSettingsDraft & { readonly version: number } {
  return { ...SiteSettings.initial().snapshot(), ...override };
}

/**
 * Function sections
 *
 * @description
 * Default sections in the wanted order, with the fields of some replaced.
 *
 * @param {readonly string[]} keys - Wanted keys.
 * @param {Readonly<Record<string, Partial<SiteSection>>>} override - Replaced fields by key.
 * @returns {SiteSettingsDraft['sections']} Sections.
 */
function sections(
  keys: readonly string[],
  override: Readonly<Record<string, Partial<SiteSection>>> = {},
): SiteSettingsDraft['sections'] {
  return keys.map((key: string): SiteSettingsDraft['sections'][number] => ({
    visible: true,
    title: null,
    menu: null,
    intro: null,
    link: null,
    ...override[key],
    key,
  }));
}

/**
 * Function refusedField
 *
 * @description
 * Contract path named by the refusal of a draft.
 *
 * @param {Partial<SiteSettingsDraft>} override - Replaced fields.
 * @returns {string | undefined} Path, or `undefined` when the draft is accepted.
 */
function refusedField(override: Partial<SiteSettingsDraft>): string | undefined {
  try {
    SiteSettings.revisionOf(draft(override));
    return undefined;
  } catch (error) {
    return error instanceof InvalidValueError ? error.details[0] : 'another error';
  }
}

describe('SiteSettings', (): void => {
  it('starts with every section visible in the default order and nothing replaced', (): void => {
    const state: SiteSettingsProps = SiteSettings.initial().snapshot();
    expect(state.sections.map((section: SiteSection): string => section.key)).toEqual([
      ...SITE_SECTION_KEYS,
    ]);
    expect(state.sections.every((section: SiteSection): boolean => section.visible)).toBe(true);
    expect(state).toMatchObject({
      copy: {},
      heroTechs: [],
      socialImage: null,
      cv: { fr: null, en: null },
      availability: null,
      version: 1,
    });
  });

  it('offers the French CV in English without an English one, never the reverse', (): void => {
    const cvIn = (cv: SiteSettingsDraft['cv']): (string | null)[] => {
      const settings: SiteSettings = SiteSettings.rehydrate(draft({ cv }));
      return [settings.cvIn('fr'), settings.cvIn('en')];
    };
    expect(cvIn({ fr: CV, en: null })).toEqual([CV, CV]);
    expect(cvIn({ fr: CV, en: IMAGE })).toEqual([CV, IMAGE]);
    expect(cvIn({ fr: null, en: CV })).toEqual([null, CV]);
    expect(cvIn({ fr: null, en: null })).toEqual([null, null]);
  });

  it('references each of its media once', (): void => {
    const settings: SiteSettings = SiteSettings.rehydrate(
      draft({ socialImage: IMAGE, cv: { fr: CV, en: CV } }),
    );
    expect(settings.mediaIds()).toEqual([IMAGE, CV]);
  });

  it('keeps the wanted order, trims the texts and keeps its version', (): void => {
    const settings: SiteSettings = SiteSettings.rehydrate({ ...draft(), version: 4 });
    settings.revise(
      SiteSettings.revisionOf(
        draft({
          sections: sections(['journey', 'projects', 'skills', 'about', 'faq', 'contact'], {
            about: { visible: false },
            projects: {
              title: { fr: ' Travaux ', en: ' Work ' },
              link: { fr: 'Tout voir', en: 'See all' },
            },
          }),
          copy: { 'hero.hello': { fr: ' Bonjour ', en: 'Hello ' } },
          heroTechs: ['angular'],
          socialImage: IMAGE,
        }),
      ),
    );
    const state: SiteSettingsProps = settings.snapshot();
    expect(state.version).toBe(4);
    expect(state.sections[0]?.key).toBe('journey');
    expect(state.sections[1]?.title).toEqual({ fr: 'Travaux', en: 'Work' });
    expect(state.sections[3]).toMatchObject({ key: 'about', visible: false });
    expect(state.copy).toEqual({ 'hero.hello': { fr: 'Bonjour', en: 'Hello' } });
    expect(settings.mediaIds()).toEqual([IMAGE]);
    expect(SiteSettings.initial().mediaIds()).toEqual([]);
  });

  it.each([
    ['a missing section', { sections: sections(['projects', 'contact']) }, 'sections'],
    [
      'a repeated section',
      { sections: sections(['projects', 'projects', 'skills', 'about', 'journey', 'contact']) },
      'sections',
    ],
    [
      'an unknown section',
      { sections: sections(['blog', 'projects', 'skills', 'about', 'journey', 'contact']) },
      'sections',
    ],
    [
      'a contact that is not last',
      { sections: sections(['projects', 'skills', 'about', 'journey', 'contact', 'faq']) },
      'sections',
    ],
    [
      'a hidden contact',
      { sections: sections(SITE_SECTION_KEYS, { contact: { visible: false } }) },
      'sections.5.visible',
    ],
    [
      'a link on a section without one',
      { sections: sections(SITE_SECTION_KEYS, { skills: { link: { fr: 'a', en: 'b' } } }) },
      'sections.1.link',
    ],
    [
      'a menu name over 20 characters',
      {
        sections: sections(SITE_SECTION_KEYS, {
          faq: { menu: { fr: 'Questions', en: 'x'.repeat(21) } },
        }),
      },
      'sections.4.menu.en',
    ],
    ['an unknown text', { copy: { 'hero.gone': { fr: 'a', en: 'b' } } }, 'copy.hero.gone'],
    ['a name of an object', { copy: { toString: { fr: 'a', en: 'b' } } }, 'copy.toString'],
    [
      'a text in one language',
      { copy: { 'hero.hello': { fr: 'Bonjour', en: ' ' } } },
      'copy.hero.hello.en',
    ],
    ['a repeated technology', { heroTechs: ['vue', 'vue'] }, 'heroTechs'],
    ['a malformed technology', { heroTechs: ['Vue.js'] }, 'heroTechs'],
    [
      'seventeen technologies',
      { heroTechs: Array.from({ length: 17 }, (_: unknown, i: number): string => `t${i}`) },
      'heroTechs',
    ],
    ['a blank social image', { socialImage: ' ' }, 'socialImage'],
    ['a blank CV', { cv: { fr: CV, en: ' ' } }, 'cv.en'],
    [
      'a day out of the calendar',
      { availability: { text: { fr: 'a', en: 'b' }, until: '2027-02-30' } },
      'availability.until',
    ],
    [
      'an availability over 60 characters',
      { availability: { text: { fr: 'x'.repeat(61), en: 'b' }, until: null } },
      'availability.text.fr',
    ],
  ] satisfies readonly (readonly [string, Partial<SiteSettingsDraft>, string])[])(
    'refuses %s under its contract path',
    (_label: string, override: Partial<SiteSettingsDraft>, field: string): void => {
      expect(refusedField(override)).toBe(field);
    },
  );

  it('accepts every text at its longest length', (): void => {
    for (const [key, max] of Object.entries(SITE_COPY_LIMITS)) {
      const text: string = 'x'.repeat(max);
      expect(refusedField({ copy: { [key]: { fr: text, en: text } } })).toBeUndefined();
      expect(refusedField({ copy: { [key]: { fr: `${text}x`, en: text } } })).toBe(
        `copy.${key}.fr`,
      );
    }
  });

  it('drops the stored keys the site no longer has', (): void => {
    const settings: SiteSettings = SiteSettings.rehydrate(
      draft({
        sections: sections(['blog', ...SITE_SECTION_KEYS]),
        copy: { 'hero.gone': { fr: '', en: '' }, 'hero.hello': { fr: 'Bonjour', en: 'Hello' } },
      }),
    );
    expect(settings.snapshot().copy).toEqual({ 'hero.hello': { fr: 'Bonjour', en: 'Hello' } });
    expect(settings.snapshot().sections).toHaveLength(SITE_SECTION_KEYS.length);
  });

  it.each([
    [
      ['journey', 'projects', 'about', 'contact'],
      ['journey', 'faq', 'projects', 'skills', 'about', 'contact'],
    ],
    [
      ['skills', 'contact'],
      ['projects', 'skills', 'about', 'journey', 'faq', 'contact'],
    ],
    [[], [...SITE_SECTION_KEYS]],
  ])(
    'puts a section missing from storage at its default place (%j)',
    (stored: string[], expected: string[]): void => {
      expect(
        SiteSettings.rehydrate(draft({ sections: sections(stored) }))
          .snapshot()
          .sections.map((section: SiteSection): string => section.key),
      ).toEqual(expected);
    },
  );

  it('shows the availability until its last day included', (): void => {
    const text: { fr: string; en: string } = { fr: 'Disponible', en: 'Available' };
    const settings: SiteSettings = SiteSettings.rehydrate(
      draft({ availability: { text, until: '2027-03-31' } }),
    );
    expect(settings.availabilityOn('2027-03-31')).toEqual(text);
    expect(settings.availabilityOn('2027-04-01')).toBeNull();
    expect(
      SiteSettings.rehydrate(draft({ availability: { text, until: null } })).availabilityOn(
        '2099-01-01',
      ),
    ).toEqual(text);
    expect(SiteSettings.initial().availabilityOn('2027-01-01')).toBeNull();
  });

  it('refuses a stored version below 1', (): void => {
    expect((): SiteSettings => SiteSettings.rehydrate({ ...draft(), version: 0 })).toThrow(
      InvalidValueError,
    );
  });
});

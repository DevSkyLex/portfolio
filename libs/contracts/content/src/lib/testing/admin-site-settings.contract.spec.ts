import {
  AdminSiteSettingsDtoSchema,
  SITE_COPY_LIMITS,
  SITE_SETTINGS_LIMITS,
  type SiteSettingsRequest,
  SiteSettingsRequestSchema,
} from '@internal/content-contracts/lib/admin-site-settings.contract';
import settings from '@internal/content-contracts/lib/testing/admin-site-settings.fixture.json';

/**
 * Constant pair
 *
 * @description
 * Text of `length` characters in both languages.
 */
const pair: (length: number) => { fr: string; en: string } = (
  length: number,
): { fr: string; en: string } => ({ fr: 'x'.repeat(length), en: 'y'.repeat(length) });

/**
 * Function paths
 *
 * @description
 * Paths refused by the request schema for the fixture with some fields replaced.
 *
 * @param {Record<string, unknown>} override - Replaced fields.
 * @returns {string[]} Dotted paths, empty when the request is valid.
 */
function paths(override: Record<string, unknown>): string[] {
  return (
    SiteSettingsRequestSchema.safeParse({ ...settings, ...override }).error?.issues.map(
      (issue): string => issue.path.join('.'),
    ) ?? []
  );
}

describe('AdminSiteSettingsDtoSchema', (): void => {
  it('accepts the fixture shared by the service and the admin screen', (): void => {
    expect(AdminSiteSettingsDtoSchema.parse(settings)).toEqual(settings);
  });

  it('rejects a version below 1', (): void => {
    expect(AdminSiteSettingsDtoSchema.safeParse({ ...settings, version: 0 }).success).toBe(false);
  });
});

describe('SiteSettingsRequestSchema', (): void => {
  it('keeps the editable fields only and trims the texts', (): void => {
    const parsed: SiteSettingsRequest = SiteSettingsRequestSchema.parse({
      ...settings,
      copy: { 'hero.hello': { fr: ' Bonjour ', en: ' Hello ' } },
    });
    expect(Object.keys(parsed)).toEqual([
      'sections',
      'copy',
      'heroTechs',
      'socialImage',
      'cv',
      'availability',
    ]);
    expect(parsed.copy).toEqual({ 'hero.hello': { fr: 'Bonjour', en: 'Hello' } });
  });

  it('accepts every text at its exact bound and refuses one character more', (): void => {
    for (const [key, max] of Object.entries(SITE_COPY_LIMITS)) {
      expect(paths({ copy: { [key]: pair(max) } })).toEqual([]);
      expect(paths({ copy: { [key]: pair(max + 1) } })).toEqual([
        `copy.${key}.fr`,
        `copy.${key}.en`,
      ]);
    }
  });

  it('refuses a text key that the site does not have', (): void => {
    expect(paths({ copy: { 'hero.unknown': pair(4) } })).toEqual(['copy']);
  });

  it('requires both languages of a text', (): void => {
    expect(paths({ copy: { 'hero.hello': { fr: 'Bonjour' } } })).toEqual(['copy.hero.hello.en']);
    expect(paths({ copy: { 'hero.hello': { fr: ' ', en: 'Hello' } } })).toEqual([
      'copy.hero.hello.fr',
    ]);
  });

  it('requires the six sections once each', (): void => {
    expect(paths({ sections: settings.sections.slice(1) })).toEqual(['sections']);
    expect(paths({ sections: [settings.sections[1], ...settings.sections.slice(1)] })).toEqual([
      'sections',
    ]);
    expect(
      paths({ sections: settings.sections.map((s) => ({ ...s, title: pair(49) })) }),
    ).toContain('sections.0.title.fr');
  });

  it('bounds the hero technologies and refuses a repeated or malformed key', (): void => {
    const techs: string[] = Array.from(
      { length: SITE_SETTINGS_LIMITS.heroTechs },
      (_: unknown, index: number): string => `tech-${index}`,
    );
    expect(paths({ heroTechs: techs })).toEqual([]);
    expect(paths({ heroTechs: [] })).toEqual([]);
    expect(paths({ heroTechs: [...techs, 'more'] })).toEqual(['heroTechs']);
    expect(paths({ heroTechs: ['vue', 'vue'] })).toEqual(['heroTechs']);
    expect(paths({ heroTechs: ['Vue.js'] })).toEqual(['heroTechs.0']);
  });

  it('reads the last day of the availability as a calendar date or none', (): void => {
    const text: { fr: string; en: string } = pair(SITE_SETTINGS_LIMITS.availability);
    expect(paths({ availability: null })).toEqual([]);
    expect(paths({ availability: { text, until: null } })).toEqual([]);
    expect(paths({ availability: { text, until: '2027-02-30' } })).toEqual(['availability.until']);
    expect(paths({ availability: { text, until: '2027-02-28T10:00:00Z' } })).toEqual([
      'availability.until',
    ]);
  });

  it('names the social image by its identifier', (): void => {
    expect(paths({ socialImage: null })).toEqual([]);
    expect(paths({ socialImage: '/media/a.webp' })).toEqual(['socialImage']);
  });

  it('names one CV per language or none, and requires both', (): void => {
    const { cv }: typeof settings = settings;
    expect(paths({ cv: { fr: null, en: null } })).toEqual([]);
    expect(paths({ cv: { fr: null, en: cv.fr } })).toEqual([]);
    expect(paths({ cv: { fr: cv.fr } })).toEqual(['cv.en']);
    expect(paths({ cv: { fr: '/media/cv.pdf', en: null } })).toEqual(['cv.fr']);
    expect(paths({ cv: undefined })).toEqual(['cv']);
  });
});

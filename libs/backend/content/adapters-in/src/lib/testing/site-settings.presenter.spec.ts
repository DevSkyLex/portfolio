import type { MediaRecord } from '@vfortin/content-application';
import { type SiteSettingsDto, SiteSettingsDtoSchema } from '@vfortin/content-contracts';
import { type SiteSection, SiteSettings } from '@vfortin/content-domain';
import { toSiteSettingsDto } from '@internal/content-adapters-in/lib/http/presenters/site-settings/site-settings.presenter';

/**
 * Constant IMAGE
 *
 * @description
 * Stored social image with its small variant.
 */
const IMAGE: MediaRecord = {
  id: '8c9d0e1f-2a3b-4c5d-8e6f-7a8b9c0d1e2f',
  kind: 'image',
  width: 1200,
  height: 630,
  bytes: 10,
  sha256: 'card',
  hasSmall: true,
  createdAt: new Date(0),
  unlinkedAt: null,
};

/**
 * Constant CV
 *
 * @description
 * Stored French CV; the settings have no English one.
 */
const CV: MediaRecord = {
  ...IMAGE,
  id: '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d',
  kind: 'document',
  width: 0,
  height: 0,
  bytes: 184320,
  sha256: 'cv',
  hasSmall: false,
};

/**
 * Constant SETTINGS
 *
 * @description
 * Settings that replace one title, one text, the hero technologies, the social image and the
 * availability.
 */
const SETTINGS: SiteSettings = SiteSettings.rehydrate({
  sections: SiteSettings.initial()
    .snapshot()
    .sections.map((section: SiteSection): SiteSection =>
      section.key === 'faq'
        ? { ...section, visible: false, title: { fr: 'Questions', en: 'Answers' } }
        : section,
    ),
  copy: { 'hero.hello': { fr: 'Bonjour', en: 'Hello' } },
  heroTechs: ['vue'],
  socialImage: IMAGE.id,
  cv: { fr: CV.id, en: null },
  availability: { text: { fr: 'Disponible', en: 'Available' }, until: '2027-03-31' },
  version: 2,
});

describe('toSiteSettingsDto', (): void => {
  it('resolves the texts to the locale and the image to its public files', (): void => {
    const site = (locale: 'fr' | 'en'): SiteSettingsDto =>
      SiteSettingsDtoSchema.parse(
        toSiteSettingsDto(SETTINGS, new Map([[IMAGE.id, IMAGE]]), locale, '2027-03-31'),
      );
    expect(site('en').sections[4]).toEqual({
      key: 'faq',
      visible: false,
      title: 'Answers',
      menu: null,
      intro: null,
      link: null,
    });
    expect(site('fr').copy).toEqual({ 'hero.hello': 'Bonjour' });
    expect(site('en').copy).toEqual({ 'hero.hello': 'Hello' });
    expect(site('fr').socialImage).toEqual({
      src: `/media/${IMAGE.id}.webp`,
      small: `/media/${IMAGE.id}-960.webp`,
      width: 1200,
      height: 630,
    });
    expect(site('fr').availability).toBe('Disponible');
  });

  it('offers the French CV and its size in both languages without an English one', (): void => {
    for (const locale of ['fr', 'en'] as const) {
      expect(toSiteSettingsDto(SETTINGS, new Map([[CV.id, CV]]), locale, '2027-03-31').cv).toEqual({
        url: `/media/${CV.id}.pdf`,
        bytes: 184320,
      });
    }
    expect(toSiteSettingsDto(SiteSettings.initial(), new Map(), 'fr', '2027-03-31').cv).toBeNull();
  });

  it('leaves out an image without its media and an availability past its last day', (): void => {
    const site: SiteSettingsDto = toSiteSettingsDto(SETTINGS, new Map(), 'fr', '2027-04-01');
    expect(site.socialImage).toBeNull();
    expect(site.cv).toBeNull();
    expect(site.availability).toBeNull();
  });
});

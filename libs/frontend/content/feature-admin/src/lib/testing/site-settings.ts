import type {
  AdminMedia,
  AdminSiteSection,
  AdminSiteSettings,
  SiteSectionKey,
} from '@vfortin/content-web-data-access/admin';

/**
 * Function siteSections
 *
 * @description
 * The six sections in the order of the home page, all shown with the texts of the site unless told otherwise.
 *
 * @param {Partial<Record<SiteSectionKey, Partial<AdminSiteSection>>>} [overrides] - Changed sections.
 *
 * @returns {readonly AdminSiteSection[]} Sections.
 */
export const siteSections = (
  overrides: Partial<Record<SiteSectionKey, Partial<AdminSiteSection>>> = {},
): readonly AdminSiteSection[] =>
  (['projects', 'skills', 'about', 'journey', 'faq', 'contact'] as const).map(
    (key: SiteSectionKey): AdminSiteSection => ({
      key,
      visible: true,
      title: null,
      menu: null,
      intro: null,
      link: null,
      ...overrides[key],
    }),
  );

/**
 * Function siteSettings
 *
 * @description
 * Settings of the site as the API answers them, at version 2: nothing replaced unless told otherwise.
 *
 * @param {Partial<AdminSiteSettings>} [overrides] - Changed fields.
 *
 * @returns {AdminSiteSettings} Settings.
 */
export const siteSettings = (overrides: Partial<AdminSiteSettings> = {}): AdminSiteSettings => ({
  sections: siteSections(),
  copy: {},
  heroTechs: [],
  socialImage: null,
  cv: { fr: null, en: null },
  availability: null,
  media: [],
  version: 2,
  ...overrides,
});

/**
 * Function siteDocument
 *
 * @description
 * A PDF of 184 900 bytes held by the media service.
 *
 * @param {string} id - Identifier.
 *
 * @returns {AdminMedia} The PDF.
 */
export const siteDocument = (id: string): AdminMedia => ({
  id,
  kind: 'document',
  src: `/media/${id}.pdf`,
  width: 0,
  height: 0,
  bytes: 184_900,
});

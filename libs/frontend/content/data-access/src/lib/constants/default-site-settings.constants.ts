import type { SiteSection, SiteSectionKey, SiteSettings } from '@vfortin/content-web-model';

/**
 * Constant DEFAULT_SITE_SETTINGS
 *
 * @description
 * Settings of a site its owner has not changed: every section shown in the default order with the
 * texts of the site. It mirrors the default of `ContentSnapshotSchema.site`, which the browser cannot
 * import (D10), for a snapshot written before the settings and for pages rendered without a snapshot.
 *
 * @type {SiteSettings}
 */
export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  sections: (
    ['projects', 'skills', 'about', 'journey', 'faq', 'contact'] as const satisfies SiteSectionKey[]
  ).map((key: SiteSectionKey): SiteSection => ({
    key,
    visible: true,
    title: null,
    menu: null,
    intro: null,
    link: null,
  })),
  copy: {},
  heroTechs: [],
  socialImage: null,
  cv: null,
  availability: null,
};

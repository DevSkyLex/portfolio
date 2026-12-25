import type { SiteSectionKey } from '@vfortin/content-web-data-access/admin';

/**
 * Constant SITE_SECTION_CONTENTS
 *
 * @description
 * Administration page that holds the content of each section of the home page. The contact has none: its
 * texts are in the « Textes » tab of the same page.
 *
 * @type {Readonly<Record<SiteSectionKey, string | null>>}
 */
export const SITE_SECTION_CONTENTS: Readonly<Record<SiteSectionKey, string | null>> = {
  projects: '/admin/articles',
  skills: '/admin/skills',
  about: '/admin/information',
  journey: '/admin/experiences',
  faq: '/admin/faq',
  contact: null,
};

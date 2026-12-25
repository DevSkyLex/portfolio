import type { SiteSectionKey } from '@vfortin/content-web-data-access/admin';
import type { SiteSectionTexts } from '@internal/content-web-feature-admin/lib/models/site-section-texts/site-section-texts.interface';

/**
 * Constant SITE_SECTION_DEFAULTS
 *
 * @description
 * Heading, name in the navigation, introduction and link of each section of the home page while its owner
 * has written none, compared with the catalogue of the site like `SITE_COPY_DEFAULTS`.
 *
 * @type {Readonly<Record<SiteSectionKey, SiteSectionTexts>>}
 */
export const SITE_SECTION_DEFAULTS: Readonly<Record<SiteSectionKey, SiteSectionTexts>> = {
  projects: {
    title: { fr: 'Projets', en: 'Projects' },
    menu: { fr: 'Projets', en: 'Projects' },
    intro: null,
    link: { fr: 'Tous les projets', en: 'All projects' },
  },
  skills: {
    title: { fr: 'Ce que je fais', en: 'What I do' },
    menu: { fr: 'Ce que je fais', en: 'What I do' },
    intro: null,
    link: null,
  },
  about: {
    title: { fr: 'À propos', en: 'About' },
    menu: { fr: 'À propos', en: 'About' },
    intro: null,
    link: null,
  },
  journey: {
    title: { fr: 'Parcours', en: 'Journey' },
    menu: { fr: 'Parcours', en: 'Journey' },
    intro: null,
    link: null,
  },
  faq: {
    title: { fr: 'Questions fréquentes', en: 'Frequently asked questions' },
    menu: { fr: 'FAQ', en: 'FAQ' },
    intro: null,
    link: { fr: 'Toutes les questions', en: 'All questions' },
  },
  contact: {
    title: { fr: 'Contact', en: 'Contact' },
    menu: { fr: 'Contact', en: 'Contact' },
    intro: {
      fr: 'Pour un poste, une mission ou une question.',
      en: 'For a job, a project or a question.',
    },
    link: null,
  },
};

import type {
  SITE_COPY_LIMITS as CONTRACT_COPY_LIMITS,
  SITE_SETTINGS_LIMITS as CONTRACT_SETTINGS_LIMITS,
} from '@vfortin/content-contracts';

/**
 * Constant SITE_SETTINGS_LIMITS
 *
 * @description
 * Browser copy of the contract's limits (longest text per language, number of hero technologies). The
 * browser imports no value from the contracts (D10); the type fails the build when a number differs.
 *
 * @type {typeof CONTRACT_SETTINGS_LIMITS}
 */
export const SITE_SETTINGS_LIMITS: typeof CONTRACT_SETTINGS_LIMITS = {
  title: 48,
  menu: 20,
  intro: 200,
  link: 32,
  availability: 60,
  heroTechs: 16,
};

/**
 * Constant SITE_COPY_LIMITS
 *
 * @description
 * Browser copy of the replaceable texts and of their longest length per language, checked by its type
 * as `SITE_SETTINGS_LIMITS`.
 *
 * @type {typeof CONTRACT_COPY_LIMITS}
 */
export const SITE_COPY_LIMITS: typeof CONTRACT_COPY_LIMITS = {
  'hero.titleFirst': 24,
  'hero.titleSecond': 24,
  'hero.hello': 80,
  'hero.subtitle': 220,
  'hero.projects': 24,
  'hero.contact': 24,
  'timeline.today': 24,
  'contact.send': 32,
  'contact.sentTitle': 60,
  'contact.subjectJob': 40,
  'contact.subjectProject': 40,
  'contact.subjectOther': 40,
  'articles.title': 32,
  'notFound.title': 48,
  'notFound.text': 160,
  'maintenance.title': 48,
  'seo.home.title': 70,
  'seo.home.description': 170,
  'seo.articles.title': 70,
  'seo.articles.description': 170,
  'seo.faq.title': 70,
  'seo.faq.description': 170,
  'seo.notice.title': 70,
  'seo.notice.description': 170,
  'seo.privacy.title': 70,
  'seo.privacy.description': 170,
};

import {
  SITE_COPY_LIMITS,
  SITE_SETTINGS_LIMITS,
  type BilingualText,
  type SiteCopyKey,
  type SiteSectionKey,
} from '@vfortin/content-web-data-access/admin';
import { SITE_COPY_DEFAULTS } from '@internal/content-web-feature-admin/lib/constants/site-copy-defaults.constants';
import { SITE_SECTION_DEFAULTS } from '@internal/content-web-feature-admin/lib/constants/site-section-defaults.constants';
import type { SiteSectionTexts } from '@internal/content-web-feature-admin/lib/models/site-section-texts/site-section-texts.interface';
import { siteMessage } from '@internal/content-web-feature-admin/lib/testing/site-messages';

/**
 * Constant MESSAGES
 *
 * @description
 * Message of the site behind each replaceable text. The titles of the search results are those of the routes,
 * which the pages serve.
 */
const MESSAGES: Readonly<Record<SiteCopyKey, string>> = {
  'hero.titleFirst': 'hero.titleFirst',
  'hero.titleSecond': 'hero.titleSecond',
  'hero.hello': 'hero.hello',
  'hero.subtitle': 'hero.subtitle',
  'hero.projects': 'hero.projects',
  'hero.contact': 'hero.contact',
  'timeline.today': 'timeline.today',
  'contact.send': 'contact.send',
  'contact.sentTitle': 'contact.sent.title',
  'contact.subjectJob': 'contact.subject.job',
  'contact.subjectProject': 'contact.subject.project',
  'contact.subjectOther': 'contact.subject.other',
  'articles.title': 'section.articles',
  'notFound.title': 'error.404.title',
  'notFound.text': 'error.404.body',
  'maintenance.title': 'maintenance.title',
  'seo.home.title': 'route.home',
  'seo.home.description': 'meta.description',
  'seo.articles.title': 'route.articles',
  'seo.articles.description': 'articles.description',
  'seo.faq.title': 'route.faq',
  'seo.faq.description': 'faq.description',
  'seo.notice.title': 'route.legalNotice',
  'seo.notice.description': 'legal.notice.description',
  'seo.privacy.title': 'route.privacy',
  'seo.privacy.description': 'legal.privacy.description',
};

/**
 * Constant SECTION_MESSAGES
 *
 * @description
 * Messages of the site behind the texts of each section, `null` where the site shows none.
 */
const SECTION_MESSAGES: Readonly<
  Record<SiteSectionKey, Readonly<Record<keyof SiteSectionTexts, string | null>>>
> = {
  projects: {
    title: 'section.projects',
    menu: 'nav.projects',
    intro: null,
    link: 'projects.more',
  },
  skills: { title: 'section.work', menu: 'nav.work', intro: null, link: null },
  about: { title: 'section.about', menu: 'nav.about', intro: null, link: null },
  journey: { title: 'section.timeline', menu: 'nav.timeline', intro: null, link: null },
  faq: { title: 'section.faq', menu: 'nav.faq', intro: null, link: 'faq.more' },
  contact: { title: 'section.contact', menu: 'nav.contact', intro: 'contact.lead', link: null },
};

/**
 * Function served
 *
 * @description
 * Text of the site as a page shows it: a template breaks its lines anywhere.
 *
 * @param {string} id - Message.
 *
 * @returns {BilingualText} Both languages, on one line.
 */
function served(id: string): BilingualText {
  const line = (text: string): string => text.replace(/[ \n\r\t]+/g, ' ').trim();
  const { fr, en }: BilingualText = siteMessage(id);
  return { fr: line(fr), en: line(en) };
}

describe('SITE_COPY_DEFAULTS', (): void => {
  it.each(Object.entries(MESSAGES) as [SiteCopyKey, string][])(
    'shows for %s what the site says (%s)',
    (key: SiteCopyKey, id: string): void => {
      expect(SITE_COPY_DEFAULTS[key]).toEqual(served(id));
    },
  );

  it('covers every replaceable text, each short enough for its field', (): void => {
    expect(Object.keys(SITE_COPY_DEFAULTS).sort()).toEqual(Object.keys(SITE_COPY_LIMITS).sort());
    for (const [key, texts] of Object.entries(SITE_COPY_DEFAULTS) as [
      SiteCopyKey,
      BilingualText,
    ][]) {
      expect([key, Math.max(texts.fr.length, texts.en.length) <= SITE_COPY_LIMITS[key]]).toEqual([
        key,
        true,
      ]);
    }
  });
});

describe('SITE_SECTION_DEFAULTS', (): void => {
  it.each(Object.keys(SECTION_MESSAGES) as SiteSectionKey[])(
    'shows for the section %s what the site says',
    (key: SiteSectionKey): void => {
      for (const part of ['title', 'menu', 'intro', 'link'] as const) {
        const id: string | null = SECTION_MESSAGES[key][part];
        const texts: Readonly<BilingualText> | null = SITE_SECTION_DEFAULTS[key][part];
        expect(texts).toEqual(id === null ? null : served(id));
        if (texts)
          expect(Math.max(texts.fr.length, texts.en.length)).toBeLessThanOrEqual(
            SITE_SETTINGS_LIMITS[part],
          );
      }
    },
  );
});

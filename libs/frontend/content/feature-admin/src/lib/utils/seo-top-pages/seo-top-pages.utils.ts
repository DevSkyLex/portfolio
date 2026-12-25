import type { AnalyticsData, SeoAudit } from '@vfortin/content-web-data-access/admin';
import { SEO_PAGE_LABELS } from '@internal/content-web-feature-admin/lib/constants/seo-dashboard-labels.constants';
import type { SeoPage } from '@internal/content-web-feature-admin/lib/models/seo-page/seo-page.interface';

/**
 * Constant LOCALE_PREFIX
 *
 * @description
 * Language segment opening a public address; an address without one is French.
 *
 * @type {RegExp}
 */
const LOCALE_PREFIX: RegExp = /^\/(fr|en)(?=\/|$)/;

/**
 * Constant ARTICLE_PATH
 *
 * @description
 * Address of an article, `/projects/:slug` being its former one.
 *
 * @type {RegExp}
 */
const ARTICLE_PATH: RegExp = /^\/(?:articles|projects)\/([^/]+)$/;

/**
 * Function pageName
 *
 * @description
 * Name of a public page from its path without language: the title of an audited article, the name of a
 * known page, or `null`.
 *
 * @param {string} path - Path without its language or trailing slash (`/articles/movah`).
 * @param {SeoAudit['projects']} articles - Published articles.
 *
 * @returns {string | null} Name.
 */
function pageName(path: string, articles: SeoAudit['projects']): string | null {
  const slug: string | undefined = ARTICLE_PATH.exec(path)?.[1];
  return (
    (slug &&
      articles.find((article: SeoAudit['projects'][number]): boolean => article.slug === slug)
        ?.title) ||
    SEO_PAGE_LABELS[path] ||
    null
  );
}

/**
 * Function seoTopPages
 *
 * @description
 * Most viewed pages with a readable name. The addresses of one page in one language (`/`, `/fr`,
 * `/fr/`, a query string) add up, so that a name never shows twice; the two languages stay apart. A
 * page that is neither an article nor a known one keeps its raw path.
 *
 * @param {AnalyticsData['pages']} pages - Pages of the report.
 * @param {SeoAudit['projects']} articles - Published articles, which know their titles.
 * @param {number} limit - Pages kept.
 *
 * @returns {readonly SeoPage[]} Pages, the most viewed first.
 */
export function seoTopPages(
  pages: AnalyticsData['pages'],
  articles: SeoAudit['projects'],
  limit: number,
): readonly SeoPage[] {
  const merged: Map<string, SeoPage> = new Map();
  for (const page of pages) {
    const address: string = page.path.split(/[?#]/, 1)[0] ?? page.path;
    const english: boolean = LOCALE_PREFIX.exec(address)?.[1] === 'en';
    const path: string = address.replace(LOCALE_PREFIX, '').replace(/\/+$/, '') || '/';
    const key: string = `${english ? 'en' : 'fr'}:${path}`;
    const name: string | null = pageName(path, articles);
    merged.set(key, {
      key,
      name:
        name === null
          ? address
          : english
            ? $localize`:@@admin.dashboard.page.english:${name}:name: (anglais)`
            : name,
      views: (merged.get(key)?.views ?? 0) + page.views,
    });
  }
  return [...merged.values()]
    .sort((a: SeoPage, b: SeoPage): number => b.views - a.views)
    .slice(0, limit);
}

import type { SeoAudit } from '@vfortin/content-web-data-access/admin';
import type { SeoPage } from '@internal/content-web-feature-admin/lib/models/seo-page/seo-page.interface';
import { seoTopPages } from '@internal/content-web-feature-admin/lib/utils/seo-top-pages/seo-top-pages.utils';

/**
 * Constant ARTICLES
 *
 * @description
 * One published article; only its slug and title are read.
 */
const ARTICLES: SeoAudit['projects'] = [
  { id: 'p1', slug: 'movah', title: 'Movah' },
] as unknown as SeoAudit['projects'];

/**
 * Function named
 *
 * @description
 * Names and views of the pages kept.
 *
 * @param {readonly (readonly [string, number])[]} pages - Paths and views of the report.
 * @param {number} limit - Pages kept.
 *
 * @returns {(readonly [string, number])[]} Names and views.
 */
const named = (
  pages: readonly (readonly [string, number])[],
  limit: number = 10,
): (readonly [string, number])[] =>
  seoTopPages(
    pages.map(([path, views]: readonly [string, number]) => ({ path, views, activeUsers: 1 })),
    ARTICLES,
    limit,
  ).map((page: SeoPage): readonly [string, number] => [page.name, page.views]);

describe('seoTopPages', (): void => {
  it('names the known pages and the published articles, former addresses included', (): void => {
    expect(
      named([
        ['/', 9],
        ['/articles', 8],
        ['/articles/movah', 7],
        ['/faq', 6],
        ['/legal-notice', 5],
        ['/privacy', 4],
      ]),
    ).toEqual([
      ['Accueil', 9],
      ['Articles', 8],
      ['Movah', 7],
      ['FAQ', 6],
      ['Mentions légales', 5],
      ['Politique de confidentialité', 4],
    ]);
    expect(named([['/projects/movah', 3]])).toEqual([['Movah', 3]]);
  });

  it('adds up the addresses of one page and keeps the languages apart', (): void => {
    expect(
      named([
        ['/', 30],
        ['/articles/movah', 40],
        ['/fr/', 20],
        ['/fr/articles/movah?ref=mail', 5],
        ['/en', 12],
        ['/en/', 1],
        ['/en/articles/movah/', 6],
      ]),
    ).toEqual([
      ['Accueil', 50],
      ['Movah', 45],
      ['Accueil (anglais)', 13],
      ['Movah (anglais)', 6],
    ]);
  });

  it('keeps the path of an unknown page and only the most viewed ones', (): void => {
    expect(
      named(
        [
          ['/articles/retired', 2],
          ['/en/unknown', 4],
          ['/', 1],
        ],
        2,
      ),
    ).toEqual([
      ['/en/unknown', 4],
      ['/articles/retired', 2],
    ]);
  });
});

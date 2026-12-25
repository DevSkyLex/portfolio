import {
  PROJECT_ARTICLE_CATEGORY,
  type AdminProject,
} from '@vfortin/content-web-data-access/admin';
import { localizedArticleCategory } from '@internal/content-web-feature-admin/lib/utils/article-tags/article-tags.utils';

/**
 * Interface SiteOrder
 *
 * @description
 * Publications as the « Articles » page of the site lists them: every article, then every project, each part in the
 * stored order (`SiteContentService.publications`).
 */
export interface SiteOrder {
  readonly articles: readonly AdminProject[];
  readonly projects: readonly AdminProject[];
}

/**
 * Function isSiteProject
 *
 * @description
 * Whether the site shows a publication among its projects, the only ones of its home page: its category decides (D58),
 * not the collection it was created in.
 *
 * @param {AdminProject} publication - Publication of the administration.
 *
 * @returns {boolean} Whether its category is « Projets ».
 */
export function isSiteProject(publication: AdminProject): boolean {
  return localizedArticleCategory(publication, 'fr')?.key === PROJECT_ARTICLE_CATEGORY.key;
}

/**
 * Function siteOrder
 *
 * @description
 * Splits the stored order as the site does. The order holds everything in one list, but an article that passes a
 * project changes nothing on the site.
 *
 * @param {readonly AdminProject[]} publications - Every publication, in the stored order.
 *
 * @returns {SiteOrder} The two parts, drafts included.
 */
export function siteOrder(publications: readonly AdminProject[]): SiteOrder {
  return {
    articles: publications.filter(
      (publication: AdminProject): boolean => !isSiteProject(publication),
    ),
    projects: publications.filter(isSiteProject),
  };
}

/**
 * Function changesSiteOrder
 *
 * @description
 * Whether a visitor sees another order: drafts, and the place of an article among the projects, do not count.
 *
 * @param {readonly AdminProject[]} before - Every publication, before the move.
 * @param {readonly AdminProject[]} after - Every publication, after it.
 *
 * @returns {boolean} Whether the published publications follow one another differently.
 */
export function changesSiteOrder(
  before: readonly AdminProject[],
  after: readonly AdminProject[],
): boolean {
  const published = (publications: readonly AdminProject[]): string => {
    const { articles, projects }: SiteOrder = siteOrder(publications);
    return [...articles, ...projects]
      .filter(({ status }: AdminProject): boolean => status === 'published')
      .map(({ id }: AdminProject): string => id)
      .join();
  };
  return published(before) !== published(after);
}

import { Slug, type Article } from '@vfortin/content-domain';
import type { ContentRepositories } from '@internal/content-application/lib/ports/content/content.ports';
import type { ArticleChangeResult } from '@internal/content-application/lib/use-cases/change-article/change-article';

/**
 * Function freePlace
 *
 * @description
 * Address and position of a new publication: the first free slug from its French title, and the place
 * after every stored project and article, which share one order.
 *
 * @param {readonly Article[]} existing - Every stored publication.
 * @param {string} title - French title.
 * @returns {{ slug: Slug; position: number }} Slug and position.
 */
export function freePlace(
  existing: readonly Article[],
  title: string,
): { slug: Slug; position: number } {
  return {
    slug: Slug.fromTitle(
      title,
      new Set(existing.map((article: Article): string => article.slug.value)),
    ),
    position:
      existing.reduce(
        (last: number, article: Article): number => Math.max(last, article.position),
        -1,
      ) + 1,
  };
}

/**
 * Function insertArticle
 *
 * @description
 * Stores a new draft, takes its media out of the purge grace period (D40) and increments the list
 * version. A draft does not advance the public content revision.
 *
 * @param {ContentRepositories} repositories - Repositories of the current unit of work.
 * @param {Article} article - New draft.
 * @returns {Promise<ArticleChangeResult>} The draft at version 1, no revision and its media.
 */
export async function insertArticle(
  { projects, lists, media }: ContentRepositories,
  article: Article,
): Promise<ArticleChangeResult> {
  const mediaIds: string[] = article.mediaIds();
  await projects.insert(article);
  await lists.bump(null);
  if (mediaIds.length > 0) {
    await media.relink(mediaIds);
  }
  return {
    article,
    version: article.version,
    revision: null,
    media: await media.existing(mediaIds),
  };
}

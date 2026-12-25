import { Article } from '@vfortin/content-domain';
import type {
  Clock,
  ContentRepositories,
  ContentUnitOfWork,
} from '@internal/content-application/lib/ports/content/content.ports';
import {
  adminArticleViews,
  type AdminArticlesView,
} from '@internal/content-application/lib/use-cases/list-admin-articles/list-admin-articles.use-case';

/**
 * Interface ArticleListChangeResult
 * @interface ArticleListChangeResult
 *
 * @description
 * List of publications after a reorder, and its public content revision.
 */
export interface ArticleListChangeResult extends AdminArticlesView {
  // #region Properties
  /**
   * Property revision
   * @readonly
   *
   * @description
   * Public content revision, or `null` when no published article moved.
   */
  readonly revision: number | null;
  // #endregion
}

/**
 * Class ReorderArticles
 * @class ReorderArticles
 *
 * @description
 * Applies a new order to the projects and articles, drafts included. As for the FAQ, the precondition
 * is the list version: editing an article in another tab neither blocks a reorder nor is invalidated by one.
 */
export class ReorderArticles {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Wires the transaction boundary and the request clock.
   *
   * @param {ContentUnitOfWork} unitOfWork - Atomic article, list and revision writes.
   * @param {Clock} clock - Rebuild request time.
   */
  public constructor(
    private readonly unitOfWork: ContentUnitOfWork,
    private readonly clock: Clock,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method execute
   * @method execute
   *
   * @description
   * Checks and bumps the list version, then writes the moved positions; the content revision advances
   * only when a published article moved, since the order of the public ones cannot change otherwise.
   *
   * @param {number} expectedVersion - List version read by the client (`If-Match`).
   * @param {readonly string[]} ids - Every publication, in the wanted order.
   * @throws {VersionMismatchError} When the list changed since it was read.
   * @throws {DomainError} `content.article-order-invalid` when `ids` is not a permutation.
   * @returns {Promise<ArticleListChangeResult>} Ordered list, its version and optional revision.
   */
  public execute(
    expectedVersion: number,
    ids: readonly string[],
  ): Promise<ArticleListChangeResult> {
    return this.unitOfWork.run(
      async ({
        projects,
        lists,
        media,
        buildRequests,
      }: ContentRepositories): Promise<ArticleListChangeResult> => {
        // Bumping first both checks the precondition and locks the list until commit.
        const version: number = await lists.bump(expectedVersion);
        const current: Article[] = await projects.list();
        const moved: Article[] = Article.reorder(current, ids);
        if (moved.length > 0) await projects.move(moved);
        const publicChange: boolean = moved.some((article: Article): boolean =>
          article.isPublished(),
        );
        return {
          version,
          articles: await adminArticleViews(media, current),
          revision: publicChange ? await buildRequests.request(this.clock.now()) : null,
        };
      },
    );
  }
  // #endregion
}

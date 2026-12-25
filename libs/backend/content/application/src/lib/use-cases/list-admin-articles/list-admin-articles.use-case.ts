import { Article, type PublicationKind } from '@vfortin/content-domain';
import type {
  ArticleListRepository,
  MediaRecord,
  MediaRepository,
  ArticleRepository,
} from '@internal/content-application/lib/ports/content/content.ports';
import type { AdminArticleView } from '@internal/content-application/lib/use-cases/get-admin-article/get-admin-article.use-case';

/**
 * Interface AdminArticlesView
 * @interface AdminArticlesView
 *
 * @description
 * Publications in display order and the version of their list, the precondition of a reorder.
 */
export interface AdminArticlesView {
  // #region Properties
  /**
   * Property version
   * @readonly
   *
   * @description
   * List version.
   */
  readonly version: number;

  /**
   * Property articles
   * @readonly
   *
   * @description
   * Publications with their media, in display order.
   */
  readonly articles: readonly AdminArticleView[];
  // #endregion
}

/**
 * Function adminArticleViews
 *
 * @description
 * Sorts publications in display order and attaches their media, all read at once.
 *
 * @param {MediaRepository} media - Media rows.
 * @param {readonly Article[]} articles - Publications.
 * @returns {Promise<AdminArticleView[]>} Ordered publications with their media.
 */
export async function adminArticleViews(
  media: MediaRepository,
  articles: readonly Article[],
): Promise<AdminArticleView[]> {
  const records: Map<string, MediaRecord> = new Map(
    (
      await media.existing([
        ...new Set(articles.flatMap((article: Article): string[] => article.mediaIds())),
      ])
    ).map((record: MediaRecord): [string, MediaRecord] => [record.id, record]),
  );
  return [...articles].sort(Article.compare).map((article: Article): AdminArticleView => ({
    article,
    media: article.mediaIds().flatMap((id: string): MediaRecord[] => {
      const record: MediaRecord | undefined = records.get(id);
      return record === undefined ? [] : [record];
    }),
  }));
}

/**
 * Class ListAdminArticles
 * @class ListAdminArticles
 *
 * @description
 * Lists all administration projects, including drafts, in display order with their media.
 */
export class ListAdminArticles {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Receives the repositories that read project aggregates, the list version and media rows.
   *
   * @param {ArticleRepository} projects - Article repository.
   * @param {ArticleListRepository} lists - List version.
   * @param {MediaRepository} media - Media rows.
   */
  public constructor(
    private readonly projects: ArticleRepository,
    private readonly lists: ArticleListRepository,
    private readonly media: MediaRepository,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method execute
   * @method execute
   *
   * @description
   * Returns every stored project sorted by its position. The list version is read first: a change in
   * between leaves the client with an older version, so its next reorder fails with a conflict instead
   * of applying to a list it never saw.
   *
   * @param {PublicationKind} legacyKind - Collection filter of the legacy routes.
   * @returns {Promise<AdminArticlesView>} Administration project list and its version.
   */
  public async execute(legacyKind?: PublicationKind): Promise<AdminArticlesView> {
    const version: number = await this.lists.version();
    const projects: Article[] = (await this.projects.list(legacyKind)).filter(
      (project: Article): boolean => legacyKind === undefined || project.kind === legacyKind,
    );
    return { version, articles: await adminArticleViews(this.media, projects) };
  }
  // #endregion
}

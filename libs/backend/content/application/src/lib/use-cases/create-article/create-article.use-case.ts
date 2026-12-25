import { Article, type ArticleRevision, type PublicationKind } from '@vfortin/content-domain';
import type {
  ContentRepositories,
  ContentUnitOfWork,
  IdGenerator,
} from '@internal/content-application/lib/ports/content/content.ports';
import type { ArticleChangeResult } from '@internal/content-application/lib/use-cases/change-article/change-article';
import {
  freePlace,
  insertArticle,
} from '@internal/content-application/lib/use-cases/insert-article/insert-article';
import { assertArticleMedia } from '@internal/content-application/lib/use-cases/revise-article/revise-article.use-case';

/**
 * Class CreateArticle
 * @class CreateArticle
 *
 * @description
 * Adds a draft project after the last one. Its slug derives from the French title and stays fixed
 * afterwards (the public URL); a draft does not advance the public content revision.
 */
export class CreateArticle {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Wires the transaction boundary and the identifier source.
   *
   * @param {ContentUnitOfWork} unitOfWork - Atomic project and media writes.
   * @param {IdGenerator} ids - Identifier of the new project.
   */
  public constructor(
    private readonly unitOfWork: ContentUnitOfWork,
    private readonly ids: IdGenerator,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method execute
   * @method execute
   *
   * @description
   * Picks the first free slug from the French title and the position after the last publication,
   * refuses a media that is unknown or of the wrong kind (`assertArticleMedia`), inserts the draft,
   * takes its media out of the purge grace period (D40) and increments the list version.
   *
   * @param {ArticleRevision} revision - Content of the new project.
   * @returns {Promise<ArticleChangeResult>} Created draft, version 1, no revision and its media.
   */
  public execute(
    revision: ArticleRevision,
    legacyKind?: PublicationKind,
  ): Promise<ArticleChangeResult> {
    return this.unitOfWork.run(
      async (repositories: ContentRepositories): Promise<ArticleChangeResult> => {
        const project: Article = Article.create(
          {
            id: this.ids.next(),
            ...freePlace(await repositories.projects.list(), revision.title.fr),
            kind: legacyKind ?? 'article',
          },
          revision,
        );
        assertArticleMedia(project, await repositories.media.existing(project.mediaIds()));
        return insertArticle(repositories, project);
      },
    );
  }
  // #endregion
}

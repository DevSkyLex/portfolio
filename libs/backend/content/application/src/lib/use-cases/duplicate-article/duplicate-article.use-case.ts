import type { Article, PublicationKind } from '@vfortin/content-domain';
import { NotFoundError } from '@internal/content-application/lib/errors/application-error';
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

/**
 * Class DuplicateArticle
 * @class DuplicateArticle
 *
 * @description
 * Copies the stored version of a project or an article into a new draft, last in the order
 * (`Article.duplicate`). Both reference the same media, which the purge keeps while either does.
 */
export class DuplicateArticle {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Wires the transaction boundary and the identifier source.
   *
   * @param {ContentUnitOfWork} unitOfWork - Atomic article, list and media writes.
   * @param {IdGenerator} ids - Identifier of the copy.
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
   * Reads the source, then inserts its copy with the first free slug from the title of the copy.
   *
   * @param {string} id - Publication to copy.
   * @param {PublicationKind} legacyKind - Collection the source must belong to, for the legacy routes.
   * @throws {NotFoundError} When the source is absent.
   * @returns {Promise<ArticleChangeResult>} The new draft, version 1, no revision and its media.
   */
  public execute(id: string, legacyKind?: PublicationKind): Promise<ArticleChangeResult> {
    return this.unitOfWork.run(
      async (repositories: ContentRepositories): Promise<ArticleChangeResult> => {
        const source: Article | null = await repositories.projects.get(id);
        if (source === null || (legacyKind !== undefined && source.kind !== legacyKind)) {
          throw new NotFoundError('Article');
        }
        const existing: Article[] = await repositories.projects.list();
        return insertArticle(
          repositories,
          source.duplicate({
            id: this.ids.next(),
            ...freePlace(existing, source.copyTitle().fr),
          }),
        );
      },
    );
  }
  // #endregion
}

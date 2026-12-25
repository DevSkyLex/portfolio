import type { Article, PublicationKind } from '@vfortin/content-domain';
import {
  ArticlePublishedError,
  NotFoundError,
} from '@internal/content-application/lib/errors/application-error';
import type {
  Clock,
  ContentRepositories,
  ContentUnitOfWork,
} from '@internal/content-application/lib/ports/content/content.ports';

/**
 * Class DeleteArticle
 * @class DeleteArticle
 *
 * @description
 * Deletes a draft with optimistic locking. Its media start their purge grace period (D40); one that
 * another content still references is kept by the purge. Nothing public changes, so the content revision
 * does not advance.
 */
export class DeleteArticle {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Wires the transaction boundary and the unlink time source.
   *
   * @param {ContentUnitOfWork} unitOfWork - Atomic article, list and media writes.
   * @param {Clock} clock - Unlink time.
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
   * Refuses a published article, deletes the draft if it still has `expectedVersion`, unlinks its media
   * and increments the list version. The other positions keep their gaps, which the order ignores.
   *
   * @param {string} id - Publication to delete.
   * @param {number} expectedVersion - Version read before deleting.
   * @param {PublicationKind} legacyKind - Collection it must belong to, for the legacy routes.
   * @throws {NotFoundError} When it is absent.
   * @throws {ArticlePublishedError} When it is published.
   * @throws {VersionMismatchError} When it changed in the meantime.
   * @returns {Promise<{ version: number }>} New list version.
   */
  public execute(
    id: string,
    expectedVersion: number,
    legacyKind?: PublicationKind,
  ): Promise<{ version: number }> {
    return this.unitOfWork.run(
      async ({ projects, lists, media }: ContentRepositories): Promise<{ version: number }> => {
        const article: Article | null = await projects.get(id);
        if (article === null || (legacyKind !== undefined && article.kind !== legacyKind)) {
          throw new NotFoundError('Article');
        }
        if (article.isPublished()) {
          throw new ArticlePublishedError();
        }
        await projects.delete(id, expectedVersion);
        const mediaIds: string[] = article.mediaIds();
        if (mediaIds.length > 0) {
          await media.markUnlinked(mediaIds, this.clock.now());
        }
        return { version: await lists.bump(null) };
      },
    );
  }
  // #endregion
}

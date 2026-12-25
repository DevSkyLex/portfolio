import {
  LOCALES,
  type Article,
  type ArticleRevision,
  type Locale,
  type LocalizedArticleBody,
  type PublicationKind,
} from '@vfortin/content-domain';
import {
  CoverNotImageError,
  FigureNotVisualError,
  MediaNotFoundError,
} from '@internal/content-application/lib/errors/application-error';
import type {
  Clock,
  ContentRepositories,
  ContentUnitOfWork,
  MediaRecord,
} from '@internal/content-application/lib/ports/content/content.ports';
import {
  type ArticleChangeResult,
  changeArticle,
} from '@internal/content-application/lib/use-cases/change-article/change-article';
import { PUBLISHED_LOCALES } from '@internal/content-application/lib/use-cases/published-locales/published-locales';

/**
 * Class ReviseArticle
 * @class ReviseArticle
 *
 * @description
 * Applies editable project fields using the aggregate's publication completeness rules, and keeps the
 * purge state of the media it references in step (D40).
 */
export class ReviseArticle {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Wires the unit of work and timestamp source for project, media and revision writes.
   *
   * @param {ContentUnitOfWork} unitOfWork - Atomic content write boundary.
   * @param {Clock} clock - Request and unlink timestamp source.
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
   * Applies an edit while preserving the aggregate's identity and persistence-managed fields. A
   * published project is rejected if the edit removes required locale content, and any revision
   * referencing a media that is unknown or of the wrong kind is refused (`assertArticleMedia`). In the
   * same unit of work, media no longer referenced start their purge grace period and media referenced again
   * leave it.
   *
   * @param {string} id - Article identifier.
   * @param {number} expectedVersion - Version read before the command.
   * @param {ArticleRevision} revision - Editable fields to apply.
   * @returns {Promise<ArticleChangeResult>} Updated project, its media and optional queued revision.
   */
  public execute(
    id: string,
    expectedVersion: number,
    revision: ArticleRevision,
    legacyKind?: PublicationKind,
  ): Promise<ArticleChangeResult> {
    return changeArticle(
      this.unitOfWork,
      this.clock,
      id,
      expectedVersion,
      async (project: Article, { media }: ContentRepositories): Promise<void> => {
        const before: string[] = project.mediaIds();
        project.revise(revision, PUBLISHED_LOCALES);
        const after: string[] = project.mediaIds();
        assertArticleMedia(project, await media.existing(after));
        const removed: string[] = before.filter(
          (mediaId: string): boolean => !after.includes(mediaId),
        );
        const added: string[] = after.filter(
          (mediaId: string): boolean => !before.includes(mediaId),
        );
        if (removed.length > 0) {
          await media.markUnlinked(removed, this.clock.now());
        }
        if (added.length > 0) {
          await media.relink(added);
        }
      },
      legacyKind,
    );
  }
  // #endregion
}

/**
 * Function assertArticleMedia
 *
 * @description
 * Checks the media a publication references: all stored, an image for the cover and its phone capture,
 * an image or a video for each figure.
 *
 * @param {Article} article - Publication about to be saved.
 * @param {readonly MediaRecord[]} records - Stored media among those it references.
 * @throws {MediaNotFoundError} When a media is not stored.
 * @throws {CoverNotImageError} When a cover media is not an image.
 * @throws {FigureNotVisualError} When a figure points to a document.
 */
export function assertArticleMedia(article: Article, records: readonly MediaRecord[]): void {
  const kinds: Map<string, MediaRecord['kind']> = new Map(
    records.map((record: MediaRecord): [string, MediaRecord['kind']] => [record.id, record.kind]),
  );
  const unknown: string[] = article.mediaIds().filter((id: string): boolean => !kinds.has(id));
  if (unknown.length > 0) {
    throw new MediaNotFoundError(unknown);
  }
  assertImageCover(article.coverMedia(), records);
  const body: LocalizedArticleBody = article.snapshot().article;
  const rejected: string[] = LOCALES.filter(
    (locale: Locale): boolean =>
      body[locale]?.mediaIds().some((id: string): boolean => kinds.get(id) === 'document') ?? false,
  ).map((locale: Locale): string => `article.${locale}.figures`);
  if (rejected.length > 0) {
    throw new FigureNotVisualError(rejected);
  }
}

/**
 * Function assertImageCover
 *
 * @description
 * Rejects a cover, a phone capture, a timeline logo or a social image that is not an image (D57).
 *
 * @param {ReadonlyMap<string, string>} cover - Media identifiers by field path (`Article.coverMedia`, or `logo`).
 * @param {readonly MediaRecord[]} records - Stored media the project or the entry references.
 * @throws {CoverNotImageError} When one of the cover media is a video or a document.
 */
export function assertImageCover(
  cover: ReadonlyMap<string, string>,
  records: readonly MediaRecord[],
): void {
  const others: Set<string> = new Set(
    records.flatMap((record: MediaRecord): string[] =>
      record.kind === 'image' ? [] : [record.id],
    ),
  );
  const rejected: string[] = [...cover].flatMap(([field, id]: [string, string]): string[] =>
    others.has(id) ? [field] : [],
  );
  if (rejected.length > 0) {
    throw new CoverNotImageError(rejected);
  }
}

import { lockContentRevision } from '@internal/content-adapters-out/lib/persistence/repositories/publication/publication-lock';
import {
  type ArticleListRepository,
  type ContentRepositories,
  type ContentUnitOfWork,
  type ArticleRepository,
  type SiteBuildRequestRepository,
  VersionMismatchError,
} from '@vfortin/content-application';
import type {
  LocalizedText,
  LocalizedTextProps,
  Article,
  ArticleCoverImage,
  LocalizedArticleBody,
  ArticleProps,
  PublicationKind,
} from '@vfortin/content-domain';
import { and, desc, eq, gt, lte, sql } from 'drizzle-orm';
import type {
  ContentDatabase,
  ContentTransaction,
} from '@internal/content-adapters-out/lib/persistence/database/content-database';
import { toArticle } from '@internal/content-adapters-out/lib/persistence/mappers/content/content.mappers';
import { DrizzleMediaRepository } from '@internal/content-adapters-out/lib/persistence/repositories/media/drizzle-media.repository';
import {
  type CoverImageColumn,
  articleList,
  contentRevision,
  projects,
  siteBuildRequests,
  publicationState,
} from '@internal/content-adapters-out/lib/persistence/schema/content.schema';

/**
 * Constant ARTICLE_LIST_ID
 *
 * @description
 * Identifier of the singleton list row.
 */
const ARTICLE_LIST_ID: number = 1;

/**
 * Constant props
 *
 * @description
 * Converts normalized localized text back to the JSON representation stored in PostgreSQL.
 */
const props = (text: LocalizedText): LocalizedTextProps => text.toProps();

/**
 * Function coverImage
 *
 * @description
 * Stored form of one picture of a cover, leaving out an absent English alternative text.
 *
 * @param {ArticleCoverImage} image - Domain picture.
 * @returns {CoverImageColumn} Column value.
 */
function coverImage(image: ArticleCoverImage): CoverImageColumn {
  const { fr, en } = image.alt;
  return { media: image.media, alt: en === undefined ? { fr } : { fr, en } };
}

/**
 * Function editableColumns
 *
 * @description
 * Stored values of a project's editable content and status, shared by the insert and the update.
 *
 * @param {Article} project - Aggregate to persist.
 * @returns {Omit<typeof projects.$inferInsert, 'id' | 'slug' | 'position' | 'version'>} Column values.
 */
function editableColumns(
  project: Article,
): Omit<typeof projects.$inferInsert, 'id' | 'slug' | 'position' | 'version'> {
  const p: ReturnType<Article['snapshot']> = project.snapshot();
  const article: LocalizedArticleBody = p.article;
  const { keywords, ...seoTexts } = p.seo.toProps();
  return {
    kind: project.kind,
    taxonomy: {
      category:
        p.taxonomy.category === null
          ? null
          : { key: p.taxonomy.category.key, label: props(p.taxonomy.category.label) },
      tags: p.taxonomy.tags.map((tag) => ({ key: tag.key, label: props(tag.label) })),
    },
    title: props(p.title),
    summary: props(p.summary),
    lead: props(p.lead),
    period: p.period.toProps(),
    client: props(p.client),
    role: props(p.role),
    place: props(p.place),
    siteUrl: p.siteUrl,
    techs: [...p.techs],
    featured: p.featured,
    status: p.status,
    article:
      article.en === undefined
        ? { fr: article.fr.toProps() }
        : { fr: article.fr.toProps(), en: article.en.toProps() },
    cover:
      p.cover === null
        ? null
        : {
            ...coverImage(p.cover),
            ...(p.cover.phone == null ? {} : { phone: coverImage(p.cover.phone) }),
          },
    // Texts and keywords live in separate columns (migration 0005).
    seo: seoTexts,
    seoKeywords: keywords,
  };
}

/**
 * Class DrizzleArticleRepository
 * @class DrizzleArticleRepository
 *
 * @description
 * Implements project reads and optimistic-locking updates using the content Drizzle tables.
 */
export class DrizzleArticleRepository implements ArticleRepository {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Receives the transaction-capable content database used for project queries.
   *
   * @param {ContentDatabase} db - Typed Drizzle database.
   */
  public constructor(private readonly db: ContentDatabase) {}
  // #endregion

  // #region Methods
  /**
   * Method list
   * @method list
   *
   * @description
   * Loads all project rows and rehydrates them into validated aggregates.
   *
   * @returns {Promise<Article[]>} Stored projects, including drafts.
   */
  public async list(kind?: PublicationKind): Promise<Article[]> {
    return (
      await this.db
        .select()
        .from(projects)
        .where(kind === undefined ? undefined : eq(projects.kind, kind))
    ).map(toArticle);
  }

  /**
   * Method get
   * @method get
   *
   * @description
   * Loads one project row and maps it to a domain aggregate when present.
   *
   * @param {string} id - Article identifier.
   * @returns {Promise<Article | null>} Aggregate, or `null` when absent.
   */
  public async get(id: string): Promise<Article | null> {
    const [row] = await this.db.select().from(projects).where(eq(projects.id, id));
    return row ? toArticle(row) : null;
  }

  /**
   * Method save
   * @method save
   *
   * @description
   * Updates editable project values and increments the stored version only when the expected
   * version still matches; rejects with `VersionMismatchError` when no row was updated.
   *
   * @param {Article} project - Aggregate state to persist.
   * @param {number} expectedVersion - Version read before the edit.
   * @returns {Promise<number>} Incremented persisted version.
   */
  public async save(project: Article, expectedVersion: number): Promise<number> {
    const p: ArticleProps = project.snapshot();
    const updated: { version: number }[] = await this.db
      .update(projects)
      .set({
        ...editableColumns(project),
        version: sql`${projects.version} + 1`,
      })
      // Optimistic locking: no row updated if someone saved in the meantime.
      .where(and(eq(projects.id, p.id), eq(projects.version, expectedVersion)))
      .returning({ version: projects.version });
    const row: { version: number } | undefined = updated[0];
    if (row === undefined) {
      throw new VersionMismatchError();
    }
    return row.version;
  }

  /**
   * Method insert
   * @method insert
   *
   * @description
   * Inserts a new project row with its identity, position and version 1.
   *
   * @param {Article} project - New aggregate.
   * @returns {Promise<void>} Completion after the insert.
   */
  public async insert(project: Article): Promise<void> {
    const p: ArticleProps = project.snapshot();
    await this.db.insert(projects).values({
      id: p.id,
      slug: p.slug.value,
      position: p.position,
      version: p.version,
      ...editableColumns(project),
    });
  }

  /**
   * Method delete
   * @method delete
   *
   * @description
   * Deletes the row where the expected version matches.
   *
   * @param {string} id - Article identifier.
   * @param {number} expectedVersion - Version read before deleting.
   * @returns {Promise<void>} Completion after the delete.
   */
  public async delete(id: string, expectedVersion: number): Promise<void> {
    const deleted: { id: string }[] = await this.db
      .delete(projects)
      .where(and(eq(projects.id, id), eq(projects.version, expectedVersion)))
      .returning({ id: projects.id });
    if (deleted.length === 0) {
      throw new VersionMismatchError();
    }
  }

  /**
   * Method move
   * @method move
   *
   * @description
   * Writes the `position` column of the supplied publications.
   *
   * @param {readonly Article[]} moved - Moved aggregates.
   * @returns {Promise<void>} Completion after the updates.
   */
  public async move(moved: readonly Article[]): Promise<void> {
    for (const project of moved) {
      await this.db
        .update(projects)
        .set({ position: project.position })
        .where(eq(projects.id, project.id));
    }
  }
  // #endregion
}

/**
 * Class DrizzleArticleListRepository
 * @class DrizzleArticleListRepository
 *
 * @description
 * List version over the singleton row of `content.article_list`, created on first bump.
 */
export class DrizzleArticleListRepository implements ArticleListRepository {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Receives the database or transaction handle.
   *
   * @param {ContentDatabase} db - Typed Drizzle database.
   */
  public constructor(private readonly db: ContentDatabase) {}
  // #endregion

  // #region Methods
  /**
   * Method version
   * @method version
   *
   * @description
   * Reads the list version; a missing row reads as 1, the version `bump` starts from.
   *
   * @returns {Promise<number>} List version.
   */
  public async version(): Promise<number> {
    const [row] = await this.db
      .select({ version: articleList.version })
      .from(articleList)
      .where(eq(articleList.id, ARTICLE_LIST_ID));
    return row?.version ?? 1;
  }

  /**
   * Method bump
   * @method bump
   *
   * @description
   * Increments the version with an upsert (a missing row counts as version 1), which row-locks the
   * list until commit; with `expectedVersion`, a plain conditional update instead.
   *
   * @param {number | null} expectedVersion - Version read by the client, or `null`.
   * @returns {Promise<number>} New list version.
   */
  public async bump(expectedVersion: number | null): Promise<number> {
    if (expectedVersion === null) {
      const [row] = await this.db
        .insert(articleList)
        .values({ id: ARTICLE_LIST_ID, version: 2 })
        .onConflictDoUpdate({
          target: articleList.id,
          set: { version: sql`${articleList.version} + 1` },
        })
        .returning({ version: articleList.version });
      return row?.version ?? 2;
    }
    const [row] = await this.db
      .update(articleList)
      .set({ version: sql`${articleList.version} + 1` })
      .where(and(eq(articleList.id, ARTICLE_LIST_ID), eq(articleList.version, expectedVersion)))
      .returning({ version: articleList.version });
    if (row !== undefined) return row.version;
    // A missing row reads as version 1: create it at 2, unless a concurrent writer just did.
    const created: { version: number }[] =
      expectedVersion === 1
        ? await this.db
            .insert(articleList)
            .values({ id: ARTICLE_LIST_ID, version: 2 })
            .onConflictDoNothing()
            .returning({ version: articleList.version })
        : [];
    if (created[0] === undefined) {
      throw new VersionMismatchError('The list changed in the meantime; reload it.');
    }
    return created[0].version;
  }
  // #endregion
}

/**
 * Class DrizzleSiteBuildRequestRepository
 * @class DrizzleSiteBuildRequestRepository
 *
 * @description
 * Persists content revision increments and coordinates rebuild outbox claims and delivery state.
 */
export class DrizzleSiteBuildRequestRepository implements SiteBuildRequestRepository {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Receives the database handle used for revision and outbox operations.
   *
   * @param {ContentDatabase} db - Typed Drizzle database.
   */
  public constructor(private readonly db: ContentDatabase) {}
  // #endregion

  // #region Methods
  /**
   * Method request
   * @method request
   *
   * @description
   * Atomically increments the revision visible to live public content readers.
   *
   * @param {Date} now - Request creation time.
   * @returns {Promise<number>} New public content revision.
   */
  public async request(_now: Date): Promise<number> {
    void _now;
    const [row] = await this.db
      .insert(contentRevision)
      .values({ id: 1, revision: 1 })
      .onConflictDoUpdate({
        target: contentRevision.id,
        set: { revision: sql`${contentRevision.revision} + 1` },
      })
      .returning({ revision: contentRevision.revision });
    return row?.revision ?? 1;
  }

  /**
   * Method claimLatest
   * @method claimLatest
   *
   * @description
   * Serializes workers on the revision row, refuses active leases and leases the newest due request.
   * The newest request covers all older revisions.
   *
   * @param {Date} now - Current time used for lease and retry checks.
   * @param {Date} leaseUntil - Expiration of the claim being created.
   * @returns {Promise<{ revision: number; attempts: number } | null>} Claim details or `null` when
   * no request is available.
   */
  public async claimLatest(
    now: Date,
    leaseUntil: Date,
  ): Promise<{ revision: number; attempts: number } | null> {
    return this.db.transaction(
      async (tx: ContentTransaction): Promise<{ revision: number; attempts: number } | null> => {
        // The revision row serializes claims across instances. Another request is blocked only while
        // its lease remains active; after expiry, a worker may reclaim it.
        await tx
          .select({ id: contentRevision.id })
          .from(contentRevision)
          .where(eq(contentRevision.id, 1))
          .for('update');
        const [batch] = await tx.select().from(publicationState).where(eq(publicationState.id, 1));
        if (batch?.frozen !== null && batch?.frozen !== undefined) return null;
        const [active] = await tx
          .select({ revision: siteBuildRequests.revision })
          .from(siteBuildRequests)
          .where(
            and(eq(siteBuildRequests.status, 'pending'), gt(siteBuildRequests.claimedUntil, now)),
          )
          .limit(1);
        if (active !== undefined) {
          return null;
        }

        // Only the most recent pending revision matters: it covers the previous ones.
        const [latest] = await tx
          .select({
            revision: siteBuildRequests.revision,
            nextAttemptAt: siteBuildRequests.nextAttemptAt,
          })
          .from(siteBuildRequests)
          .where(eq(siteBuildRequests.status, 'pending'))
          .orderBy(desc(siteBuildRequests.revision))
          .limit(1);
        if (latest === undefined || latest.nextAttemptAt > now) {
          return null;
        }
        const [claimed] = await tx
          .update(siteBuildRequests)
          .set({ claimedUntil: leaseUntil })
          .where(eq(siteBuildRequests.revision, latest.revision))
          .returning({
            revision: siteBuildRequests.revision,
            attempts: siteBuildRequests.attempts,
          });
        return claimed ?? null;
      },
    );
  }

  /**
   * Method markDispatched
   * @method markDispatched
   *
   * @description
   * Marks pending requests through the successfully dispatched revision as complete.
   *
   * @param {number} revision - Highest delivered content revision.
   * @param {Date} now - Completion timestamp.
   * @returns {Promise<void>} Completion after pending requests are marked dispatched.
   */
  public async markDispatched(revision: number, now: Date): Promise<void> {
    await this.db
      .update(siteBuildRequests)
      .set({ status: 'dispatched', dispatchedAt: now, claimedUntil: null, lastError: null })
      .where(
        and(eq(siteBuildRequests.status, 'pending'), lte(siteBuildRequests.revision, revision)),
      );
  }

  /**
   * Method markFailed
   * @method markFailed
   *
   * @description
   * Increments the attempt count, clears the lease and stores a bounded error for later retry.
   *
   * @param {number} revision - Failed revision.
   * @param {string} reason - Failure detail, truncated to 500 characters.
   * @param {Date} nextAttemptAt - Earliest time the worker may retry.
   * @returns {Promise<void>} Completion after the failed request is scheduled for retry.
   */
  public async markFailed(revision: number, reason: string, nextAttemptAt: Date): Promise<void> {
    await this.db
      .update(siteBuildRequests)
      .set({
        attempts: sql`${siteBuildRequests.attempts} + 1`,
        nextAttemptAt,
        claimedUntil: null,
        lastError: reason.slice(0, 500),
      })
      .where(eq(siteBuildRequests.revision, revision));
  }
  // #endregion
}

/**
 * Class DrizzleContentUnitOfWork
 * @class DrizzleContentUnitOfWork
 *
 * @description
 * Runs project, list, media and revision changes in one transaction.
 */
export class DrizzleContentUnitOfWork implements ContentUnitOfWork {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Receives the database handle that creates the shared write transaction.
   *
   * @param {ContentDatabase} db - Typed Drizzle database.
   */
  public constructor(private readonly db: ContentDatabase) {}
  // #endregion

  // #region Methods
  /**
   * Method run
   * @method run
   * @template T - Value returned by the transaction callback.
   *
   * @description
   * Executes the supplied callback with project, media and revision repositories bound to one
   * transaction.
   *
   * @param {(repositories: ContentRepositories) => Promise<T>} work - Atomic operation.
   * @returns {Promise<T>} Callback result after transaction completion.
   */
  public run<T>(work: (repositories: ContentRepositories) => Promise<T>): Promise<T> {
    return this.db.transaction(async (tx: ContentTransaction): Promise<T> => {
      await lockContentRevision(tx);
      return work({
        projects: new DrizzleArticleRepository(tx),
        lists: new DrizzleArticleListRepository(tx),
        buildRequests: new DrizzleSiteBuildRequestRepository(tx),
        media: new DrizzleMediaRepository(tx),
      });
    });
  }
  // #endregion
}

import { Article, ArticleSeo, Slug } from '@vfortin/content-domain';
import { eq } from 'drizzle-orm';
import {
  type ArticleChangeResult,
  type ArticleListChangeResult,
  DeleteArticle,
  DuplicateArticle,
  GetPublishedContent,
  ListAdminArticles,
  PUBLISHED_LOCALES,
  ReorderArticles,
  UnpublishArticle,
  VersionMismatchError,
} from '@vfortin/content-application';
import { fileURLToPath } from 'node:url';
import { seedContent } from '@internal/content-adapters-out/lib/seed/content.seed';
import {
  type ContentDatabaseHandle,
  migrateContentDatabase,
  openContentDatabase,
} from '@internal/content-adapters-out/lib/persistence/database/content-database';
import {
  articleList,
  contentRevision,
  projects as projectRows,
  siteBuildRequests,
} from '@internal/content-adapters-out/lib/persistence/schema/content.schema';
import {
  DrizzleContentUnitOfWork,
  DrizzleArticleListRepository,
  DrizzleArticleRepository,
  DrizzleSiteBuildRequestRepository,
} from '@internal/content-adapters-out/lib/persistence/repositories/content-admin/drizzle-content-admin.repositories';
import { DrizzleContentSnapshotReader } from '@internal/content-adapters-out/lib/persistence/repositories/content/drizzle-content.repositories';
import { DrizzleMediaRepository } from '@internal/content-adapters-out/lib/persistence/repositories/media/drizzle-media.repository';

/**
 * Constant MIGRATIONS
 *
 * @description
 * Absolute content-service migration directory used to prepare the in-memory database.
 */
const MIGRATIONS: string = fileURLToPath(
  new URL('../../../../../../../../../../apps/content-service/migrations', import.meta.url),
);

/**
 * Constant now
 *
 * @description
 * Fixed instant used by repository tests for deterministic outbox timestamps.
 */
const now: Date = new Date('2026-11-02T10:00:00Z');

describe('Content administration (Postgres via PGlite)', (): void => {
  let handle: ContentDatabaseHandle;

  beforeEach(async (): Promise<void> => {
    handle = await openContentDatabase('pglite:memory');
    await migrateContentDatabase(handle, MIGRATIONS);
    await seedContent(handle.db);
  });

  afterEach(async (): Promise<void> => {
    await handle.close();
  });

  it('saves a change and increments the version, only once per version read', async (): Promise<void> => {
    const repository: DrizzleArticleRepository = new DrizzleArticleRepository(handle.db);
    const project: Article | null = await repository.get('project-library-trails');
    if (!project) throw new Error('project missing');
    project.unpublish();
    await expect(repository.save(project, 1)).resolves.toBe(2);
    await expect(repository.save(project, 1)).rejects.toBeInstanceOf(VersionMismatchError);
    expect((await repository.get('project-library-trails'))?.status).toBe('draft');
    await expect(repository.get('absent')).resolves.toBeNull();
    expect((await repository.list()).map((p): string => p.id)).toContain('project-library-trails');
  });

  it('inserts a new project at version 1 and refuses a slug already used', async (): Promise<void> => {
    const repository: DrizzleArticleRepository = new DrizzleArticleRepository(handle.db);
    const source: Article | null = await repository.get('project-library-trails');
    if (!source) throw new Error('project missing');
    const created: Article = Article.create(
      { id: 'project-new', slug: Slug.of('nouveau'), position: 99 },
      source.snapshot(),
    );
    await repository.insert(created);
    const read: Article | null = await repository.get('project-new');
    expect(read?.snapshot()).toMatchObject({ status: 'draft', version: 1, position: 99 });
    expect(read?.slug.value).toBe('nouveau');
    expect(read?.snapshot().title.toProps()).toEqual(source.snapshot().title.toProps());
    await expect(
      repository.insert(
        Article.create(
          { id: 'project-other', slug: Slug.of('nouveau'), position: 100 },
          source.snapshot(),
        ),
      ),
    ).rejects.toThrow();
  });

  it('stores the search texts as trimmed jsonb, seeded rows starting from the empty default', async (): Promise<void> => {
    const repository: DrizzleArticleRepository = new DrizzleArticleRepository(handle.db);
    const project: Article | null = await repository.get('project-library-trails');
    if (!project) throw new Error('project missing');
    expect(project.snapshot().seo.toProps()).toEqual({ title: {}, description: {}, keywords: {} });
    project.revise(
      {
        ...project.snapshot(),
        seo: ArticleSeo.of({
          title: { fr: ' Library Trails, suivi de séries en Flutter ', en: '' },
          description: { en: 'A Flutter app to track series.' },
          keywords: { fr: [' Flutter ', 'suivi de séries'], en: [] },
        }),
      },
      PUBLISHED_LOCALES,
    );
    await expect(repository.save(project, 1)).resolves.toBe(2);
    const [row] = await handle.db
      .select({ seo: projectRows.seo, seoKeywords: projectRows.seoKeywords })
      .from(projectRows)
      .where(eq(projectRows.id, 'project-library-trails'));
    expect(row?.seo).toEqual({
      title: { fr: 'Library Trails, suivi de séries en Flutter' },
      description: { en: 'A Flutter app to track series.' },
    });
    expect(row?.seoKeywords).toEqual({ fr: ['Flutter', 'suivi de séries'] });
    const reread: Article | null = await repository.get('project-library-trails');
    expect(reread?.snapshot().seo.in('en')).toEqual({
      title: null,
      description: 'A Flutter app to track series.',
      keywords: [],
    });
    expect(reread?.snapshot().seo.in('fr').keywords).toEqual(['Flutter', 'suivi de séries']);
  });

  it('rolls back the change if the rebuild request fails (same transaction)', async (): Promise<void> => {
    const uow: DrizzleContentUnitOfWork = new DrizzleContentUnitOfWork(handle.db);
    await expect(
      uow.run(async ({ projects }) => {
        const project: Article | null = await projects.get('project-library-trails');
        if (!project) throw new Error('project missing');
        project.revise({ ...project.snapshot() }, PUBLISHED_LOCALES);
        project.unpublish();
        await projects.save(project, 1);
        throw new Error('failure after write');
      }),
    ).rejects.toThrow('failure after write');
    const reread: Article | null = await new DrizzleArticleRepository(handle.db).get(
      'project-library-trails',
    );
    expect(reread?.snapshot()).toMatchObject({ status: 'published', version: 1 });
  });

  it('increments live content revisions without queueing a rebuild', async (): Promise<void> => {
    const requests: DrizzleSiteBuildRequestRepository = new DrizzleSiteBuildRequestRepository(
      handle.db,
    );
    expect(await requests.request(now)).toBe(2);
    expect(await requests.request(now)).toBe(3);
    expect(await handle.db.select().from(siteBuildRequests)).toEqual([]);
  });

  it('leases and retries pending requests left by an earlier deployment', async (): Promise<void> => {
    const requests: DrizzleSiteBuildRequestRepository = new DrizzleSiteBuildRequestRepository(
      handle.db,
    );
    const lease: Date = new Date(now.getTime() + 60_000);
    const retry: Date = new Date(now.getTime() + 120_000);
    expect(await requests.claimLatest(now, lease)).toBeNull();
    await handle.db.insert(siteBuildRequests).values([
      { revision: 2, status: 'pending', requestedAt: now, nextAttemptAt: now },
      { revision: 3, status: 'pending', requestedAt: now, nextAttemptAt: now },
    ]);
    expect(await requests.claimLatest(now, lease)).toEqual({ revision: 3, attempts: 0 });
    expect(await requests.claimLatest(now, lease)).toBeNull();
    await requests.markFailed(3, 'failure', retry);
    expect(await requests.claimLatest(now, lease)).toBeNull();
    expect(await requests.claimLatest(retry, new Date(retry.getTime() + 60_000))).toEqual({
      revision: 3,
      attempts: 1,
    });
    await requests.markDispatched(3, retry);
    expect((await handle.db.select().from(siteBuildRequests)).map((row) => row.status)).toEqual([
      'dispatched',
      'dispatched',
    ]);
    expect(await requests.claimLatest(retry, lease)).toBeNull();
  });
});

describe('Article order, copy and deletion (Postgres via PGlite)', (): void => {
  let handle: ContentDatabaseHandle;
  let unitOfWork: DrizzleContentUnitOfWork;
  let lists: DrizzleArticleListRepository;
  const clock: { now: () => Date } = { now: (): Date => now };

  /** Identifiers of every stored publication, in display order. */
  const order = async (): Promise<string[]> =>
    (
      await new ListAdminArticles(
        new DrizzleArticleRepository(handle.db),
        lists,
        new DrizzleMediaRepository(handle.db),
      ).execute()
    ).articles.map(({ article }): string => article.id);

  /** Public content revision. */
  const revision = async (): Promise<number | undefined> =>
    (await handle.db.select().from(contentRevision))[0]?.revision;

  beforeEach(async (): Promise<void> => {
    handle = await openContentDatabase('pglite:memory');
    await migrateContentDatabase(handle, MIGRATIONS);
    await seedContent(handle.db);
    unitOfWork = new DrizzleContentUnitOfWork(handle.db);
    lists = new DrizzleArticleListRepository(handle.db);
  });

  afterEach(async (): Promise<void> => {
    await handle.close();
  });

  it('publishes a new order, leaves the article versions and refuses the version already used', async (): Promise<void> => {
    const seeded: string[] = await order();
    const wanted: string[] = [...seeded].reverse();
    const reorder: ReorderArticles = new ReorderArticles(unitOfWork, clock);
    const result: ArticleListChangeResult = await reorder.execute(1, wanted);
    expect(result).toMatchObject({ version: 2, revision: 2 });
    expect(await order()).toEqual(wanted);
    expect(
      (
        await new GetPublishedContent(new DrizzleContentSnapshotReader(handle.db)).execute()
      ).articles.map((article: Article): string => article.id),
    ).toEqual(wanted);
    expect(
      (await handle.db.select().from(projectRows)).every(({ version }): boolean => version === 1),
    ).toBe(true);
    await expect(reorder.execute(1, seeded)).rejects.toBeInstanceOf(VersionMismatchError);
  });

  it('rolls back the version bump of an incomplete order', async (): Promise<void> => {
    await expect(
      new ReorderArticles(unitOfWork, clock).execute(1, ['project-library-trails']),
    ).rejects.toMatchObject({ code: 'content.article-order-invalid' });
    expect(await lists.version()).toBe(1);
    expect(await revision()).toBe(1);
  });

  it('copies then deletes a draft, bumping the list and never the public revision', async (): Promise<void> => {
    const seeded: string[] = await order();
    const copy: ArticleChangeResult = await new DuplicateArticle(unitOfWork, {
      next: (): string => 'copy',
    }).execute('project-library-trails');
    expect(copy).toMatchObject({ version: 1, revision: null });
    expect(await order()).toEqual([...seeded, 'copy']);
    expect(await lists.version()).toBe(2);
    const repository: DrizzleArticleRepository = new DrizzleArticleRepository(handle.db);
    const source: Article | null = await repository.get('project-library-trails');
    const stored: Article | null = await repository.get('copy');
    expect(stored?.slug.value).toBe('parcours-de-lecture-copie');
    expect(stored?.snapshot()).toMatchObject({ status: 'draft', featured: false });
    expect(stored?.snapshot().article.fr.toProps()).toEqual(
      source?.snapshot().article.fr.toProps(),
    );

    const remove: DeleteArticle = new DeleteArticle(unitOfWork, clock);
    await expect(remove.execute('copy', 2)).rejects.toBeInstanceOf(VersionMismatchError);
    expect(await lists.version()).toBe(2);
    await expect(remove.execute('copy', 1)).resolves.toEqual({ version: 3 });
    expect(await order()).toEqual(seeded);
    expect(await revision()).toBe(1);
  });

  it('keeps a published article until it is unpublished', async (): Promise<void> => {
    const remove: DeleteArticle = new DeleteArticle(unitOfWork, clock);
    await expect(remove.execute('project-library-trails', 1)).rejects.toMatchObject({
      code: 'content.article-published',
    });
    await new UnpublishArticle(unitOfWork, clock).execute('project-library-trails', 1);
    await remove.execute('project-library-trails', 2);
    expect(await order()).not.toContain('project-library-trails');
  });

  it('creates a missing list row when bumping from version 1', async (): Promise<void> => {
    await handle.db.delete(articleList);
    expect(await lists.version()).toBe(1);
    await expect(lists.bump(1)).resolves.toBe(2);
    await expect(lists.bump(1)).rejects.toBeInstanceOf(VersionMismatchError);
    await handle.db.delete(articleList);
    await expect(lists.bump(null)).resolves.toBe(2);
    await expect(lists.bump(4)).rejects.toBeInstanceOf(VersionMismatchError);
    // Replaying the seed moves the version too: an order read before it fails.
    await seedContent(handle.db);
    expect(await lists.version()).toBe(3);
  });
});

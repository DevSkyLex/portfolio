import {
  DeleteArticle,
  DuplicateArticle,
  GetPublishedContent,
  MEDIA_GRACE_MS,
  PurgeMedia,
  ReorderArticles,
  ReviseSiteSettings,
  ReviseSkills,
  type PublishedContent,
  type SkillGroupList,
} from '@vfortin/content-application';
import { type Article, type SkillGroup, SiteSettings } from '@vfortin/content-domain';
import { eq, sql } from 'drizzle-orm';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  type ContentDatabaseHandle,
  migrateContentDatabase,
  openContentDatabase,
} from '@internal/content-adapters-out/lib/persistence/database/content-database';
import { DrizzleContentUnitOfWork } from '@internal/content-adapters-out/lib/persistence/repositories/content-admin/drizzle-content-admin.repositories';
import { DrizzleContentSnapshotReader } from '@internal/content-adapters-out/lib/persistence/repositories/content/drizzle-content.repositories';
import { DrizzleMediaRepository } from '@internal/content-adapters-out/lib/persistence/repositories/media/drizzle-media.repository';
import { DrizzleSiteSettingsUnitOfWork } from '@internal/content-adapters-out/lib/persistence/repositories/site-settings/drizzle-site-settings.repositories';
import {
  DrizzleSkillGroupRepository,
  DrizzleSkillsUnitOfWork,
} from '@internal/content-adapters-out/lib/persistence/repositories/skills/drizzle-skills.repositories';
import {
  articleList,
  media,
  projects,
  siteSettings,
  skillList,
} from '@internal/content-adapters-out/lib/persistence/schema/content.schema';
import { seedContent } from '@internal/content-adapters-out/lib/seed/content.seed';

/**
 * Constant MIGRATIONS
 *
 * @description
 * Absolute content-service migration directory.
 */
const MIGRATIONS: string = fileURLToPath(
  new URL('../../../../../../../../apps/content-service/migrations', import.meta.url),
);

/**
 * Constant FIRST
 *
 * @description
 * Tag of the first migration that the stored content precedes (D61, then D62).
 */
const FIRST: string = '0022_site_settings';

/**
 * Constant IMAGE
 *
 * @description
 * Cover shared by an article and its copy.
 */
const IMAGE: string = '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d';

/**
 * Function migrationsBefore
 *
 * @description
 * Copies the migrations preceding `FIRST` into a directory with a truncated journal.
 *
 * @param {string} root - Directory receiving the copy.
 * @returns {string} Migration directory without the settings and the lists.
 */
function migrationsBefore(root: string): string {
  const journal: { entries: { tag: string }[] } = JSON.parse(
    readFileSync(join(MIGRATIONS, 'meta', '_journal.json'), 'utf8'),
  );
  const entries: { tag: string }[] = journal.entries.slice(
    0,
    journal.entries.findIndex((entry: { tag: string }): boolean => entry.tag === FIRST),
  );
  mkdirSync(join(root, 'meta'), { recursive: true });
  for (const entry of entries) {
    copyFileSync(join(MIGRATIONS, `${entry.tag}.sql`), join(root, `${entry.tag}.sql`));
  }
  writeFileSync(join(root, 'meta', '_journal.json'), JSON.stringify({ ...journal, entries }));
  return root;
}

describe('Site settings and list migrations on stored content (PGlite)', (): void => {
  let directory: string;
  let handle: ContentDatabaseHandle;
  let now: Date;
  const clock: { now: () => Date } = { now: (): Date => now };

  /** Public content, read without a cache. */
  const read = (): Promise<PublishedContent> =>
    new GetPublishedContent(new DrizzleContentSnapshotReader(handle.db)).execute();

  beforeEach(async (): Promise<void> => {
    now = new Date('2026-12-24T09:00:00Z');
    directory = mkdtempSync(join(tmpdir(), 'content-settings-'));
    // The seed writes the new tables too: seed a complete database, then give its rows to an old one.
    const seeded: ContentDatabaseHandle = await openContentDatabase('pglite:memory');
    await migrateContentDatabase(seeded, MIGRATIONS);
    await seedContent(seeded.db);
    handle = await openContentDatabase('pglite:memory');
    await migrateContentDatabase(handle, migrationsBefore(directory));
    for (const table of [
      'projects',
      'timeline_entries',
      'faq_entries',
      'skill_groups',
      'profile',
      'legal_documents',
      'content_revision',
    ]) {
      const { rows } = (await seeded.db.execute(
        sql`select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) as rows from content.${sql.identifier(table)} t`,
      )) as unknown as { rows: { rows: unknown }[] };
      await handle.db.execute(sql`delete from content.${sql.identifier(table)}`);
      await handle.db.execute(
        sql`insert into content.${sql.identifier(table)} select * from jsonb_populate_recordset(null::content.${sql.identifier(table)}, ${JSON.stringify(rows[0]?.rows)}::jsonb)`,
      );
    }
    await seeded.close();
    // Positions counted per collection until D62: an article and a project may share one.
    await handle.db.execute(sql`update content.projects set position = 0 where position = 1`);
    await migrateContentDatabase(handle, MIGRATIONS);
  });

  afterEach(async (): Promise<void> => {
    await handle.close();
    rmSync(directory, { recursive: true, force: true });
  });

  it('writes no data and leaves the public site as it was', async (): Promise<void> => {
    for (const table of [siteSettings, skillList, articleList]) {
      expect(await handle.db.select().from(table)).toEqual([]);
    }
    const content: PublishedContent = await read();
    expect(content.settings.snapshot()).toEqual(SiteSettings.initial().snapshot());
    expect(content.articles.length).toBeGreaterThan(1);
    expect(content.skills.length).toBeGreaterThan(0);
  });

  it('accepts the first save of each document at version 1, once', async (): Promise<void> => {
    const settings: ReviseSiteSettings = new ReviseSiteSettings(
      new DrizzleSiteSettingsUnitOfWork(handle.db),
      clock,
    );
    const defaults: ReturnType<SiteSettings['snapshot']> = SiteSettings.initial().snapshot();
    await settings.execute(1, { ...defaults, heroTechs: ['vue'] });
    await expect(settings.execute(1, defaults)).rejects.toMatchObject({
      code: 'content.version-mismatch',
    });
    const stored: SkillGroupList = await new DrizzleSkillGroupRepository(handle.db).load();
    expect(stored.version).toBe(1);
    const skills: ReviseSkills = new ReviseSkills(new DrizzleSkillsUnitOfWork(handle.db), clock, {
      next: (): string => 'new',
    });
    const reversed: SkillGroup[] = [...stored.groups].reverse();
    await skills.execute(
      1,
      reversed.map((group: SkillGroup) => ({
        id: group.id,
        domain: { fr: group.domain.fr, en: group.domain.in('en') },
        usage: { fr: group.usage.fr, en: group.usage.in('en') },
        techs: group.techs.map(({ key }): string => key),
      })),
    );
    const content: PublishedContent = await read();
    expect(content.skills.map(({ id, techs }) => ({ id, techs }))).toEqual(
      reversed.map(({ id, techs }) => ({ id, techs })),
    );
    expect(content.settings.snapshot().heroTechs).toEqual(['vue']);
  });

  it('orders publications that shared a position', async (): Promise<void> => {
    const before: string[] = (await read()).articles.map((article: Article): string => article.id);
    const wanted: string[] = [...before].reverse();
    const ids: string[] = [
      ...wanted,
      ...(await handle.db.select().from(projects))
        .map(({ id }): string => id)
        .filter((id: string): boolean => !wanted.includes(id)),
    ];
    await new ReorderArticles(new DrizzleContentUnitOfWork(handle.db), clock).execute(1, ids);
    expect((await read()).articles.map((article: Article): string => article.id)).toEqual(wanted);
    expect(
      (await handle.db.select().from(projects)).map(({ position }): number => position).sort(),
    ).toEqual(ids.map((_id: string, index: number): number => index));
  });

  it('keeps the media a deleted draft shared with its copy until the copy goes too', async (): Promise<void> => {
    await handle.db.insert(media).values({
      id: IMAGE,
      width: 10,
      height: 10,
      bytes: 10,
      sha256: 'shared',
      hasSmall: false,
      createdAt: now,
      unlinkedAt: null,
    });
    const [source] = await handle.db.select().from(projects);
    const id: string = source?.id ?? '';
    await handle.db
      .update(projects)
      .set({ status: 'draft', cover: { media: IMAGE, alt: { fr: 'Accueil' } } })
      .where(eq(projects.id, id));
    const unitOfWork: DrizzleContentUnitOfWork = new DrizzleContentUnitOfWork(handle.db);
    await new DuplicateArticle(unitOfWork, { next: (): string => 'copy' }).execute(id);
    const remove: DeleteArticle = new DeleteArticle(unitOfWork, clock);
    const purge: PurgeMedia = new PurgeMedia(
      new DrizzleMediaRepository(handle.db),
      { put: vi.fn(), remove: vi.fn() },
      clock,
    );
    const wait = (): void => {
      now = new Date(now.getTime() + MEDIA_GRACE_MS + 1);
    };
    await remove.execute(id, source?.version ?? 1);
    wait();
    expect((await purge.execute()).purged).toEqual([]);
    await remove.execute('copy', 1);
    expect((await purge.execute()).purged).toEqual([]);
    wait();
    expect((await purge.execute()).purged).toEqual([IMAGE]);
  });
});

import {
  GetPublishedContent,
  type PublishedContent,
  ReviseSkills,
  type SkillGroupList,
  VersionMismatchError,
} from '@vfortin/content-application';
import type { SkillGroup, SkillGroupDraft } from '@vfortin/content-domain';
import { eq } from 'drizzle-orm';
import { fileURLToPath } from 'node:url';
import {
  type ContentDatabaseHandle,
  migrateContentDatabase,
  openContentDatabase,
} from '@internal/content-adapters-out/lib/persistence/database/content-database';
import { DrizzleContentSnapshotReader } from '@internal/content-adapters-out/lib/persistence/repositories/content/drizzle-content.repositories';
import {
  DrizzleSkillGroupRepository,
  DrizzleSkillsUnitOfWork,
} from '@internal/content-adapters-out/lib/persistence/repositories/skills/drizzle-skills.repositories';
import {
  contentRevision,
  siteBuildRequests,
  skillGroups,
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
  new URL('../../../../../../../../../../apps/content-service/migrations', import.meta.url),
);

/**
 * Constant SEEDED
 *
 * @description
 * Identifiers of the seeded groups, in display order.
 */
const SEEDED: readonly string[] = ['front-end', 'back-end', 'cms', 'outils'];

/**
 * Constant DRAFT
 *
 * @description
 * Valid group without identifier.
 */
const DRAFT: SkillGroupDraft = {
  domain: { fr: 'Données', en: 'Data' },
  usage: { fr: 'Petites API.', en: 'Small APIs.' },
  techs: ['nodejs', 'vue'],
};

/**
 * Constant clock
 *
 * @description
 * Fixed request time.
 */
const clock: { now: () => Date } = { now: (): Date => new Date('2026-12-24T09:00:00Z') };

describe('Skill groups administration (Postgres via PGlite)', (): void => {
  let handle: ContentDatabaseHandle;
  let repository: DrizzleSkillGroupRepository;
  let revise: ReviseSkills;

  beforeEach(async (): Promise<void> => {
    handle = await openContentDatabase('pglite:memory');
    await migrateContentDatabase(handle, MIGRATIONS);
    await seedContent(handle.db);
    repository = new DrizzleSkillGroupRepository(handle.db);
    revise = new ReviseSkills(new DrizzleSkillsUnitOfWork(handle.db), clock, {
      next: (): string => 'data',
    });
  });

  afterEach(async (): Promise<void> => {
    await handle.close();
  });

  it('lists the seeded groups in their order, the seed moving the list version', async (): Promise<void> => {
    const list: SkillGroupList = await repository.load();
    expect(list.groups.map(({ id }: SkillGroup): string => id)).toEqual(SEEDED);
    expect(list.version).toBe(1);
    await seedContent(handle.db);
    expect((await repository.load()).version).toBe(2);
  });

  it('replaces the list, publishes it and increments public content without a rebuild', async (): Promise<void> => {
    await handle.db
      .update(skillGroups)
      .set({ techs: [{ key: 'vue', language: 'TypeScript' }] })
      .where(eq(skillGroups.id, 'front-end'));
    await expect(
      revise.execute(1, [DRAFT, { ...DRAFT, id: 'front-end', techs: ['vue'] }]),
    ).resolves.toMatchObject({ version: 2, revision: 2 });
    const list: SkillGroupList = await repository.load();
    expect(list.version).toBe(2);
    expect(
      list.groups.map(({ id, position, techs }: SkillGroup) => ({ id, position, techs })),
    ).toEqual([
      {
        id: 'data',
        position: 0,
        techs: [
          { key: 'nodejs', language: null },
          { key: 'vue', language: 'TypeScript' },
        ],
      },
      { id: 'front-end', position: 1, techs: [{ key: 'vue', language: 'TypeScript' }] },
    ]);
    const content: PublishedContent = await new GetPublishedContent(
      new DrizzleContentSnapshotReader(handle.db),
    ).execute();
    expect(content.skills.map(({ id }: SkillGroup): string => id)).toEqual(['data', 'front-end']);
    expect((await handle.db.select().from(contentRevision))[0]?.revision).toBe(2);
    expect(await handle.db.select().from(siteBuildRequests)).toEqual([]);
  });

  it('stores an empty list', async (): Promise<void> => {
    await revise.execute(1, []);
    await expect(repository.load()).resolves.toEqual({ groups: [], version: 2 });
  });

  it('refuses a stale version and keeps the stored groups', async (): Promise<void> => {
    await expect(revise.execute(3, [])).rejects.toBeInstanceOf(VersionMismatchError);
    expect((await repository.load()).groups).toHaveLength(SEEDED.length);
    expect((await handle.db.select().from(contentRevision))[0]?.revision).toBe(1);
  });

  it('creates a missing list row when replacing from version 1', async (): Promise<void> => {
    await handle.db.delete(skillList);
    expect((await repository.load()).version).toBe(1);
    await expect(revise.execute(1, [DRAFT])).resolves.toMatchObject({ version: 2 });
    await expect(revise.execute(1, [])).rejects.toBeInstanceOf(VersionMismatchError);
  });
});

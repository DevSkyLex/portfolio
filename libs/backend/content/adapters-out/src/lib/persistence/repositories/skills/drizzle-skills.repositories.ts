import {
  type SkillGroupList,
  type SkillGroupRepository,
  type SkillsRepositories,
  type SkillsUnitOfWork,
  VersionMismatchError,
} from '@vfortin/content-application';
import type { SkillGroup } from '@vfortin/content-domain';
import { and, asc, eq } from 'drizzle-orm';
import type {
  ContentDatabase,
  ContentTransaction,
} from '@internal/content-adapters-out/lib/persistence/database/content-database';
import {
  toSkillGroup,
  toSkillRow,
} from '@internal/content-adapters-out/lib/persistence/mappers/content/content.mappers';
import { DrizzleSiteBuildRequestRepository } from '@internal/content-adapters-out/lib/persistence/repositories/content-admin/drizzle-content-admin.repositories';
import { lockContentRevision } from '@internal/content-adapters-out/lib/persistence/repositories/publication/publication-lock';
import {
  skillGroups,
  skillList,
} from '@internal/content-adapters-out/lib/persistence/schema/content.schema';

/**
 * Constant SKILL_LIST_ID
 *
 * @description
 * Identifier of the singleton skill list row.
 */
const SKILL_LIST_ID: number = 1;

/**
 * Class DrizzleSkillGroupRepository
 * @class DrizzleSkillGroupRepository
 *
 * @description
 * Skill groups over `content.skill_groups`, versioned as one list by the singleton row of
 * `content.skill_list`, created on first replacement.
 */
export class DrizzleSkillGroupRepository implements SkillGroupRepository {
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
   * Method load
   * @method load
   *
   * @description
   * Reads the version (1 without a row), then the groups by position and identifier.
   *
   * @returns {Promise<SkillGroupList>} Groups and version.
   */
  public async load(): Promise<SkillGroupList> {
    const [list] = await this.db.select().from(skillList).where(eq(skillList.id, SKILL_LIST_ID));
    const rows: (typeof skillGroups.$inferSelect)[] = await this.db
      .select()
      .from(skillGroups)
      .orderBy(asc(skillGroups.position), asc(skillGroups.id));
    return { groups: rows.map(toSkillGroup), version: list?.version ?? 1 };
  }

  /**
   * Method replace
   * @method replace
   *
   * @description
   * Bumps the version where the expected one matches, which row-locks the list until commit, then
   * rewrites every group. Runs inside a unit of work: the two writes stand or fall together.
   *
   * @param {readonly SkillGroup[]} groups - Complete list.
   * @param {number} expectedVersion - Version read before editing.
   * @returns {Promise<number>} New version.
   */
  public async replace(groups: readonly SkillGroup[], expectedVersion: number): Promise<number> {
    const version: number = await this.bump(expectedVersion);
    await this.db.delete(skillGroups);
    if (groups.length > 0) {
      await this.db.insert(skillGroups).values(groups.map(toSkillRow));
    }
    return version;
  }

  /**
   * Method bump
   * @method bump
   *
   * @description
   * Increments the list version; a missing row counts as version 1 and is created at 2, unless a
   * concurrent writer just did.
   *
   * @param {number} expectedVersion - Version read before editing.
   * @returns {Promise<number>} New version.
   */
  private async bump(expectedVersion: number): Promise<number> {
    const [row] = await this.db
      .update(skillList)
      .set({ version: expectedVersion + 1 })
      .where(and(eq(skillList.id, SKILL_LIST_ID), eq(skillList.version, expectedVersion)))
      .returning({ version: skillList.version });
    if (row !== undefined) return row.version;
    const created: { version: number }[] =
      expectedVersion === 1
        ? await this.db
            .insert(skillList)
            .values({ id: SKILL_LIST_ID, version: 2 })
            .onConflictDoNothing()
            .returning({ version: skillList.version })
        : [];
    if (created[0] === undefined) {
      throw new VersionMismatchError('The skills changed in the meantime; reload them.');
    }
    return created[0].version;
  }
  // #endregion
}

/**
 * Class DrizzleSkillsUnitOfWork
 * @class DrizzleSkillsUnitOfWork
 *
 * @description
 * Runs skill group, list version and content revision writes in one transaction.
 */
export class DrizzleSkillsUnitOfWork implements SkillsUnitOfWork {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Receives the database handle that opens the transaction.
   *
   * @param {ContentDatabase} db - Typed Drizzle database.
   */
  public constructor(private readonly db: ContentDatabase) {}
  // #endregion

  // #region Methods
  /**
   * Method run
   * @method run
   * @template T - Callback result.
   *
   * @description
   * Executes the callback with repositories bound to one transaction.
   *
   * @param {(repositories: SkillsRepositories) => Promise<T>} work - Atomic operation.
   * @returns {Promise<T>} Callback result after commit.
   */
  public run<T>(work: (repositories: SkillsRepositories) => Promise<T>): Promise<T> {
    return this.db.transaction(async (tx: ContentTransaction): Promise<T> => {
      await lockContentRevision(tx);
      return work({
        skills: new DrizzleSkillGroupRepository(tx),
        buildRequests: new DrizzleSiteBuildRequestRepository(tx),
      });
    });
  }
  // #endregion
}

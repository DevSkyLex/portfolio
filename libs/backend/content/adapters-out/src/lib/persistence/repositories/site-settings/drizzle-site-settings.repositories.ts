import {
  type SiteSettingsRepositories,
  type SiteSettingsRepository,
  type SiteSettingsUnitOfWork,
  VersionMismatchError,
} from '@vfortin/content-application';
import type { SiteSettings, SiteSettingsProps } from '@vfortin/content-domain';
import { and, eq } from 'drizzle-orm';
import type {
  ContentDatabase,
  ContentTransaction,
} from '@internal/content-adapters-out/lib/persistence/database/content-database';
import { toSiteSettings } from '@internal/content-adapters-out/lib/persistence/mappers/content/content.mappers';
import { DrizzleSiteBuildRequestRepository } from '@internal/content-adapters-out/lib/persistence/repositories/content-admin/drizzle-content-admin.repositories';
import { DrizzleMediaRepository } from '@internal/content-adapters-out/lib/persistence/repositories/media/drizzle-media.repository';
import { lockContentRevision } from '@internal/content-adapters-out/lib/persistence/repositories/publication/publication-lock';
import { siteSettings } from '@internal/content-adapters-out/lib/persistence/schema/content.schema';

/**
 * Constant SITE_SETTINGS_ID
 *
 * @description
 * Identifier of the singleton settings row.
 */
const SITE_SETTINGS_ID: number = 1;

/**
 * Class DrizzleSiteSettingsRepository
 * @class DrizzleSiteSettingsRepository
 *
 * @description
 * Site settings over the singleton row of `content.site_settings`, created on first save; the version
 * check is in the update predicate.
 */
export class DrizzleSiteSettingsRepository implements SiteSettingsRepository {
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
   * Loads the settings, the default ones when never written.
   *
   * @returns {Promise<SiteSettings>} Settings.
   */
  public async load(): Promise<SiteSettings> {
    const [row] = await this.db
      .select()
      .from(siteSettings)
      .where(eq(siteSettings.id, SITE_SETTINGS_ID));
    return toSiteSettings(row);
  }

  /**
   * Method save
   * @method save
   *
   * @description
   * Updates the row where the expected version matches; with no row and `expectedVersion` 1, creates
   * it at version 2, unless a concurrent writer just did.
   *
   * @param {SiteSettings} settings - Revised settings.
   * @param {number} expectedVersion - Version read before editing.
   * @returns {Promise<number>} New version.
   */
  public async save(settings: SiteSettings, expectedVersion: number): Promise<number> {
    const values: SiteSettingsProps = { ...settings.snapshot(), version: expectedVersion + 1 };
    const [row] = await this.db
      .update(siteSettings)
      .set(values)
      .where(and(eq(siteSettings.id, SITE_SETTINGS_ID), eq(siteSettings.version, expectedVersion)))
      .returning({ version: siteSettings.version });
    if (row !== undefined) return row.version;
    const created: { version: number }[] =
      expectedVersion === 1
        ? await this.db
            .insert(siteSettings)
            .values({ ...values, id: SITE_SETTINGS_ID })
            .onConflictDoNothing()
            .returning({ version: siteSettings.version })
        : [];
    if (created[0] === undefined) {
      throw new VersionMismatchError('The site settings changed in the meantime; reload them.');
    }
    return created[0].version;
  }
  // #endregion
}

/**
 * Class DrizzleSiteSettingsUnitOfWork
 * @class DrizzleSiteSettingsUnitOfWork
 *
 * @description
 * Runs site settings, media and content revision writes in one transaction.
 */
export class DrizzleSiteSettingsUnitOfWork implements SiteSettingsUnitOfWork {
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
   * @param {(repositories: SiteSettingsRepositories) => Promise<T>} work - Atomic operation.
   * @returns {Promise<T>} Callback result after commit.
   */
  public run<T>(work: (repositories: SiteSettingsRepositories) => Promise<T>): Promise<T> {
    return this.db.transaction(async (tx: ContentTransaction): Promise<T> => {
      await lockContentRevision(tx);
      return work({
        settings: new DrizzleSiteSettingsRepository(tx),
        media: new DrizzleMediaRepository(tx),
        buildRequests: new DrizzleSiteBuildRequestRepository(tx),
      });
    });
  }
  // #endregion
}

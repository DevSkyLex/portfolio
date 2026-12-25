import {
  type AdminSiteSettingsView,
  GetAdminSiteSettings,
  GetPublishedContent,
  MediaNotFoundError,
  type PublishedContent,
  ReviseSiteSettings,
  VersionMismatchError,
} from '@vfortin/content-application';
import { SiteSettings, type SiteSettingsDraft, type SiteSection } from '@vfortin/content-domain';
import { sql } from 'drizzle-orm';
import { fileURLToPath } from 'node:url';
import {
  type ContentDatabaseHandle,
  migrateContentDatabase,
  openContentDatabase,
} from '@internal/content-adapters-out/lib/persistence/database/content-database';
import { DrizzleContentSnapshotReader } from '@internal/content-adapters-out/lib/persistence/repositories/content/drizzle-content.repositories';
import { DrizzleMediaRepository } from '@internal/content-adapters-out/lib/persistence/repositories/media/drizzle-media.repository';
import { DrizzlePublicationRepository } from '@internal/content-adapters-out/lib/persistence/repositories/publication/drizzle-publication.repository';
import {
  DrizzleSiteSettingsRepository,
  DrizzleSiteSettingsUnitOfWork,
} from '@internal/content-adapters-out/lib/persistence/repositories/site-settings/drizzle-site-settings.repositories';
import {
  contentRevision,
  media,
  siteBuildRequests,
  siteSettings,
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
 * Constant IMAGE
 *
 * @description
 * Stored image, uploaded and referenced by nothing.
 */
const IMAGE: string = '00000000-0000-4000-8000-000000000001';

/**
 * Constant CV
 *
 * @description
 * Stored CV document, uploaded and referenced by nothing.
 */
const CV: string = '00000000-0000-4000-8000-000000000002';

/**
 * Constant UPLOADED
 *
 * @description
 * Instant of the upload.
 */
const UPLOADED: Date = new Date('2026-10-01T00:00:00Z');

/**
 * Constant clock
 *
 * @description
 * Fixed request time.
 */
const clock: { now: () => Date } = { now: (): Date => new Date('2026-12-24T09:00:00Z') };

/**
 * Function draft
 *
 * @description
 * Default settings with some fields replaced.
 *
 * @param {Partial<SiteSettingsDraft>} override - Replaced fields.
 * @returns {SiteSettingsDraft} Draft.
 */
function draft(override: Partial<SiteSettingsDraft> = {}): SiteSettingsDraft {
  return { ...SiteSettings.initial().snapshot(), ...override };
}

describe('Site settings (Postgres via PGlite)', (): void => {
  let handle: ContentDatabaseHandle;
  let repository: DrizzleSiteSettingsRepository;
  let revise: ReviseSiteSettings;

  /** Reads the public content with a reader that has no cache. */
  const read = (): Promise<PublishedContent> =>
    new GetPublishedContent(new DrizzleContentSnapshotReader(handle.db)).execute();

  beforeEach(async (): Promise<void> => {
    handle = await openContentDatabase('pglite:memory');
    await migrateContentDatabase(handle, MIGRATIONS);
    await seedContent(handle.db);
    const uploaded = {
      bytes: 10,
      hasSmall: false,
      createdAt: UPLOADED,
      unlinkedAt: UPLOADED,
    } as const;
    await handle.db.insert(media).values([
      { ...uploaded, id: IMAGE, sha256: 'card', width: 1200, height: 630 },
      { ...uploaded, id: CV, sha256: 'cv', kind: 'document', width: 0, height: 0 },
    ]);
    repository = new DrizzleSiteSettingsRepository(handle.db);
    revise = new ReviseSiteSettings(new DrizzleSiteSettingsUnitOfWork(handle.db), clock);
  });

  afterEach(async (): Promise<void> => {
    await handle.close();
  });

  it('reads the default settings while neither the migration nor the seed wrote a row', async (): Promise<void> => {
    expect(await handle.db.select().from(siteSettings)).toEqual([]);
    expect((await repository.load()).snapshot()).toEqual(SiteSettings.initial().snapshot());
    expect((await read()).settings.snapshot()).toEqual(SiteSettings.initial().snapshot());
  });

  it('stores every field, publishes it and increments public content without a rebuild', async (): Promise<void> => {
    const wanted: SiteSettingsDraft = draft({
      sections: [...SiteSettings.initial().snapshot().sections].map(
        (section: SiteSection): SiteSection =>
          section.key === 'faq'
            ? { ...section, visible: false, link: { fr: 'Toutes', en: 'All' } }
            : section,
      ),
      copy: { 'hero.hello': { fr: 'Bonjour', en: 'Hello' } },
      heroTechs: ['vue', 'git'],
      socialImage: IMAGE,
      cv: { fr: CV, en: null },
      availability: { text: { fr: 'Disponible', en: 'Available' }, until: '2027-03-31' },
    });
    await expect(revise.execute(1, wanted)).resolves.toMatchObject({ revision: 2 });
    const view: AdminSiteSettingsView = await new GetAdminSiteSettings(
      repository,
      new DrizzleMediaRepository(handle.db),
    ).execute();
    expect(view.settings.snapshot()).toEqual({ ...wanted, version: 2 });
    expect(view.media.map(({ id }): string => id).sort()).toEqual([IMAGE, CV]);
    const content: PublishedContent = await read();
    expect(content.settings.snapshot()).toEqual({ ...wanted, version: 2 });
    expect(content.media.get(IMAGE)?.width).toBe(1200);
    expect(content.media.get(CV)?.kind).toBe('document');
    expect((await handle.db.select().from(contentRevision))[0]?.revision).toBe(2);
    expect(await handle.db.select().from(siteBuildRequests)).toEqual([]);
    await expect(revise.execute(2, draft())).resolves.toMatchObject({ revision: 3 });
    expect((await repository.load()).snapshot()).toEqual({ ...draft(), version: 3 });
  });

  it('refuses a stale version, before and after the first save', async (): Promise<void> => {
    await expect(revise.execute(2, draft())).rejects.toBeInstanceOf(VersionMismatchError);
    await revise.execute(1, draft({ heroTechs: ['vue'] }));
    await expect(revise.execute(1, draft())).rejects.toBeInstanceOf(VersionMismatchError);
    expect((await repository.load()).snapshot().heroTechs).toEqual(['vue']);
    expect((await handle.db.select().from(contentRevision))[0]?.revision).toBe(2);
  });

  it('protects the social image from the purge while it is referenced', async (): Promise<void> => {
    const limit: Date = new Date('2026-12-25T00:00:00Z');
    const records: DrizzleMediaRepository = new DrizzleMediaRepository(handle.db);
    await revise.execute(1, draft({ socialImage: IMAGE }));
    expect((await records.existing([IMAGE]))[0]?.unlinkedAt).toBeNull();
    // Unlinked by another reference that goes away: the settings still protect it.
    await records.markUnlinked([IMAGE], UPLOADED);
    expect((await records.stale(limit)).map(({ id }): string => id)).toEqual([CV]);
    await expect(records.delete(IMAGE, limit)).resolves.toBe(false);
    await revise.execute(2, draft());
    expect((await records.existing([IMAGE]))[0]?.unlinkedAt).toEqual(clock.now());
    await expect(records.delete(IMAGE, limit)).resolves.toBe(true);
    await expect(revise.execute(3, draft({ socialImage: IMAGE }))).rejects.toBeInstanceOf(
      MediaNotFoundError,
    );
  });

  it.each(['fr', 'en'] as const)(
    'protects the %s CV from the purge while it is referenced',
    async (locale: 'fr' | 'en'): Promise<void> => {
      const limit: Date = new Date('2026-12-25T00:00:00Z');
      const records: DrizzleMediaRepository = new DrizzleMediaRepository(handle.db);
      await revise.execute(1, draft({ cv: { fr: null, en: null, [locale]: CV } }));
      await records.markUnlinked([CV], UPLOADED);
      expect((await records.stale(limit)).map(({ id }): string => id)).toEqual([IMAGE]);
      await expect(records.delete(CV, limit)).resolves.toBe(false);
      await revise.execute(2, draft());
      await expect(records.delete(CV, limit)).resolves.toBe(true);
    },
  );

  it('reads a row written by another version of the code', async (): Promise<void> => {
    await revise.execute(1, draft({ copy: { 'hero.hello': { fr: 'Bonjour', en: 'Hello' } } }));
    await handle.db.execute(
      sql`update content.site_settings set
        copy = copy || '{"hero.gone": {"fr": "a", "en": "b"}}'::jsonb,
        sections = sections - 1`,
    );
    const settings: SiteSettings = await repository.load();
    expect(Object.keys(settings.snapshot().copy)).toEqual(['hero.hello']);
    expect(settings.snapshot().sections.map(({ key }): string => key)).toEqual(
      SiteSettings.initial()
        .snapshot()
        .sections.map(({ key }): string => key),
    );
  });

  it('keeps the frozen settings while a batch is open, and reads the live ones for an older batch', async (): Promise<void> => {
    const publication: DrizzlePublicationRepository = new DrizzlePublicationRepository(handle.db);
    await publication.start((await publication.status()).version);
    await revise.execute(1, draft({ heroTechs: ['vue'] }));
    expect((await read()).settings.snapshot().heroTechs).toEqual([]);
    // A batch frozen by an older service version has no `settings` rows.
    await handle.db.execute(
      sql`update content.publication_state set frozen = frozen - 'settings' where id = 1`,
    );
    expect((await read()).settings.snapshot().heroTechs).toEqual(['vue']);
  });

  it('comes back to the default settings with the seed, the version still moving', async (): Promise<void> => {
    await revise.execute(1, draft({ heroTechs: ['vue'] }));
    await seedContent(handle.db);
    expect((await repository.load()).snapshot()).toEqual({ ...draft(), version: 3 });
  });
});

import { InvalidValueError, SiteSettings, type SiteSettingsDraft } from '@vfortin/content-domain';
import {
  CoverNotImageError,
  MediaNotFoundError,
  VersionMismatchError,
} from '@internal/content-application/lib/errors/application-error';
import {
  FixedClock,
  InMemoryMediaRepository,
  InMemorySiteSettings,
  mediaRecord,
} from '@internal/content-application/lib/testing/content.fakes';
import {
  type AdminSiteSettingsView,
  GetAdminSiteSettings,
} from '@internal/content-application/lib/use-cases/get-admin-site-settings/get-admin-site-settings.use-case';
import {
  ReviseSiteSettings,
  type SiteSettingsChangeResult,
} from '@internal/content-application/lib/use-cases/revise-site-settings/revise-site-settings.use-case';

/**
 * Constant EARLIER
 *
 * @description
 * Instant of an upload that no content references yet.
 */
const EARLIER: Date = new Date('2026-10-20T00:00:00Z');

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

/**
 * Function setup
 *
 * @description
 * Use cases over a store with two images and a video.
 *
 * @returns {{ store: InMemorySiteSettings; clock: FixedClock; revise: ReviseSiteSettings; get: GetAdminSiteSettings }} Units.
 */
function setup(): {
  store: InMemorySiteSettings;
  clock: FixedClock;
  revise: ReviseSiteSettings;
  get: GetAdminSiteSettings;
} {
  const store: InMemorySiteSettings = new InMemorySiteSettings(
    new InMemoryMediaRepository([
      mediaRecord('card', { unlinkedAt: EARLIER }),
      mediaRecord('other', { unlinkedAt: EARLIER }),
      mediaRecord('film', { kind: 'video', unlinkedAt: EARLIER }),
      mediaRecord('cv-fr', { kind: 'document', unlinkedAt: EARLIER }),
      mediaRecord('cv-en', { kind: 'document', unlinkedAt: EARLIER }),
    ]),
  );
  const clock: FixedClock = new FixedClock(new Date('2026-12-24T10:00:00Z'));
  return {
    store,
    clock,
    revise: new ReviseSiteSettings(store, clock),
    get: new GetAdminSiteSettings(store.settings, store.media),
  };
}

describe('GetAdminSiteSettings', (): void => {
  it('reads settings never written as the default ones at version 1', async (): Promise<void> => {
    const view: AdminSiteSettingsView = await setup().get.execute();
    expect(view.settings.snapshot()).toEqual(SiteSettings.initial().snapshot());
    expect(view.media).toEqual([]);
  });
});

describe('ReviseSiteSettings', (): void => {
  it('stores the settings, returns the new version and requests a revision', async (): Promise<void> => {
    const { store, revise, get } = setup();
    const result: SiteSettingsChangeResult = await revise.execute(
      1,
      draft({ copy: { 'hero.hello': { fr: ' Bonjour ', en: 'Hello' } }, socialImage: 'card' }),
    );
    expect(result.settings.version).toBe(2);
    expect(result.settings.snapshot().copy).toEqual({
      'hero.hello': { fr: 'Bonjour', en: 'Hello' },
    });
    expect(result.revision).toBe(2);
    expect(store.requests).toEqual([2]);
    expect(result.media.map(({ id }): string => id)).toEqual(['card']);
    const view: AdminSiteSettingsView = await get.execute();
    expect(view.settings.snapshot()).toEqual(result.settings.snapshot());
    expect(view.media.map(({ id }): string => id)).toEqual(['card']);
  });

  it('keeps the purge state of the social image in step', async (): Promise<void> => {
    const { store, clock, revise } = setup();
    await revise.execute(1, draft({ socialImage: 'card' }));
    expect(store.media.rows.get('card')?.unlinkedAt).toBeNull();
    await revise.execute(2, draft({ socialImage: 'card', heroTechs: ['vue'] }));
    expect(store.media.rows.get('card')?.unlinkedAt).toBeNull();
    await revise.execute(3, draft({ socialImage: 'other' }));
    expect(store.media.rows.get('card')?.unlinkedAt).toEqual(clock.now());
    expect(store.media.rows.get('other')?.unlinkedAt).toBeNull();
    await revise.execute(4, draft());
    expect(store.media.rows.get('other')?.unlinkedAt).toEqual(clock.now());
  });

  it('refuses a social image that is not stored or that is a video', async (): Promise<void> => {
    const { store, revise } = setup();
    await expect(revise.execute(1, draft({ socialImage: 'gone' }))).rejects.toBeInstanceOf(
      MediaNotFoundError,
    );
    await expect(revise.execute(1, draft({ socialImage: 'film' }))).rejects.toEqual(
      new CoverNotImageError(['socialImage']),
    );
    expect(store.row).toBeNull();
  });

  it('keeps the purge state of each CV in step, apart from the social image', async (): Promise<void> => {
    const { store, clock, revise } = setup();
    const unlinkedAt = (id: string): Date | null | undefined =>
      store.media.rows.get(id)?.unlinkedAt;
    const first: SiteSettingsChangeResult = await revise.execute(
      1,
      draft({ socialImage: 'card', cv: { fr: 'cv-fr', en: 'cv-en' } }),
    );
    expect(first.media.map(({ id }): string => id)).toEqual(['card', 'cv-fr', 'cv-en']);
    expect([unlinkedAt('card'), unlinkedAt('cv-fr'), unlinkedAt('cv-en')]).toEqual([
      null,
      null,
      null,
    ]);
    await revise.execute(2, draft({ socialImage: 'card', cv: { fr: 'cv-en', en: null } }));
    expect([unlinkedAt('card'), unlinkedAt('cv-fr'), unlinkedAt('cv-en')]).toEqual([
      null,
      clock.now(),
      null,
    ]);
  });

  it('refuses a CV that is not stored or not a document, and a document as social image', async (): Promise<void> => {
    const { store, revise } = setup();
    await expect(
      revise.execute(1, draft({ cv: { fr: 'gone', en: 'cv-en' } })),
    ).rejects.toMatchObject({ code: 'content.media-not-found', details: ['gone'] });
    await expect(
      revise.execute(1, draft({ cv: { fr: 'card', en: 'film' } })),
    ).rejects.toMatchObject({ code: 'content.cv-not-document', details: ['cv.fr', 'cv.en'] });
    await expect(revise.execute(1, draft({ socialImage: 'cv-fr' }))).rejects.toEqual(
      new CoverNotImageError(['socialImage']),
    );
    expect(store.row).toBeNull();
  });

  it('refuses a stale version and keeps the stored settings and media', async (): Promise<void> => {
    const { store, revise } = setup();
    await revise.execute(1, draft({ socialImage: 'card' }));
    await expect(revise.execute(1, draft({ socialImage: 'other' }))).rejects.toBeInstanceOf(
      VersionMismatchError,
    );
    expect(store.row?.socialImage).toBe('card');
    expect(store.media.rows.get('card')?.unlinkedAt).toBeNull();
    expect(store.requests).toEqual([2]);
  });

  it('refuses an invalid draft before writing', async (): Promise<void> => {
    const { store, revise } = setup();
    await expect(revise.execute(1, draft({ sections: [] }))).rejects.toBeInstanceOf(
      InvalidValueError,
    );
    expect(store.row).toBeNull();
    expect(store.requests).toEqual([]);
  });
});

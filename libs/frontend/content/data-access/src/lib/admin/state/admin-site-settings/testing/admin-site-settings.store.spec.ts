import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { AdminSiteSettingsDto } from '@vfortin/content-contracts';
import { toAdminSiteSettings } from '@internal/content-web-data-access/lib/admin/adapters/admin-site-settings/admin-site-settings.adapter';
import type { AdminSiteSettings } from '@internal/content-web-data-access/lib/admin/models/admin-site-settings/admin-site-settings.interface';
import type { SiteSettingsDraft } from '@internal/content-web-data-access/lib/admin/models/site-settings-draft/site-settings-draft.interface';
import { AdminSiteSettingsStore } from '@internal/content-web-data-access/lib/admin/state/admin-site-settings/admin-site-settings.store';
import { toSiteSettingsDraft } from '@internal/content-web-data-access/lib/admin/utils/site-settings-draft/site-settings-draft.utils';

/**
 * Constant URL
 *
 * @description
 * Endpoint of the API.
 *
 * @type {string}
 */
const URL: string = '/api/content/admin/site-settings';

/**
 * Constant DTO
 *
 * @description
 * Settings that replace a title, a text, the hero technologies, the image and the availability.
 *
 * @type {AdminSiteSettingsDto}
 */
const DTO: AdminSiteSettingsDto = {
  sections: [
    {
      key: 'projects',
      visible: true,
      title: { fr: 'Travaux', en: 'Work' },
      menu: null,
      intro: null,
      link: null,
    },
    { key: 'contact', visible: true, title: null, menu: null, intro: null, link: null },
  ],
  copy: { 'hero.hello': { fr: 'Bonjour', en: 'Hello' } },
  heroTechs: ['vue'],
  socialImage: '8c9d0e1f-2a3b-4c5d-8e6f-7a8b9c0d1e2f',
  cv: { fr: '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d', en: null },
  availability: { text: { fr: 'Disponible', en: 'Available' }, until: '2027-03-31' },
  media: [
    {
      id: '8c9d0e1f-2a3b-4c5d-8e6f-7a8b9c0d1e2f',
      kind: 'image',
      src: '/media/8c9d0e1f-2a3b-4c5d-8e6f-7a8b9c0d1e2f.webp',
      width: 1200,
      height: 630,
      bytes: 1000,
    },
  ],
  version: 4,
};

/**
 * Function setup
 *
 * @description
 * Creates the store and the HTTP testing backend.
 *
 * @returns {{ store: InstanceType<typeof AdminSiteSettingsStore>; backend: HttpTestingController }} Harness.
 */
function setup(): {
  store: InstanceType<typeof AdminSiteSettingsStore>;
  backend: HttpTestingController;
} {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), AdminSiteSettingsStore],
  });
  return {
    store: TestBed.inject<InstanceType<typeof AdminSiteSettingsStore>>(AdminSiteSettingsStore),
    backend: TestBed.inject<HttpTestingController>(HttpTestingController),
  };
}

describe('AdminSiteSettingsStore', (): void => {
  afterEach((): void => {
    TestBed.inject<HttpTestingController>(HttpTestingController).verify();
  });

  it('loads, then saves with If-Match on the version last read and last written', async (): Promise<void> => {
    const { store, backend } = setup();
    const loading: Promise<AdminSiteSettings | null> = store.load();
    expect(store.loading()).toBe(true);
    backend.expectOne({ method: 'GET', url: URL }).flush(DTO);
    expect((await loading)?.version).toBe(4);
    expect(store.loading()).toBe(false);
    const draft: SiteSettingsDraft = {
      ...toSiteSettingsDraft(toAdminSiteSettings(DTO)),
      heroTechs: ['svelte'],
    };
    const first: Promise<AdminSiteSettings | null> = store.save(draft);
    expect(store.writing()).toBe(true);
    const put: TestRequest = backend.expectOne({ method: 'PUT', url: URL });
    expect(put.request.headers.get('if-match')).toBe('"4"');
    expect(put.request.body).toMatchObject({ heroTechs: ['svelte'] });
    put.flush({ ...DTO, heroTechs: ['svelte'], version: 5 });
    expect((await first)?.version).toBe(5);
    expect(store.settings()?.heroTechs).toEqual(['svelte']);
    const second: Promise<AdminSiteSettings | null> = store.save(draft);
    const next: TestRequest = backend.expectOne(URL);
    expect(next.request.headers.get('if-match')).toBe('"5"');
    next.flush({ ...DTO, version: 6 });
    expect((await second)?.version).toBe(6);
  });

  it('reports a 412 as a conflict and keeps the version read', async (): Promise<void> => {
    const { store, backend } = setup();
    const loading: Promise<AdminSiteSettings | null> = store.load();
    backend.expectOne(URL).flush(DTO);
    await loading;
    const saving: Promise<AdminSiteSettings | null> = store.save(
      toSiteSettingsDraft(toAdminSiteSettings(DTO)),
    );
    backend
      .expectOne(URL)
      .flush(
        { code: 'content.version-mismatch', title: 'Stale' },
        { status: 412, statusText: 'Precondition Failed' },
      );
    expect(await saving).toBeNull();
    expect(store.conflict()).toBe(true);
    expect(store.settings()?.version).toBe(4);
    store.resetWriteState();
    expect(store.conflict()).toBe(false);
  });

  it('does not save before a read, and reports a failed one', async (): Promise<void> => {
    const { store, backend } = setup();
    expect(await store.save(toSiteSettingsDraft(toAdminSiteSettings(DTO)))).toBeNull();
    const loading: Promise<AdminSiteSettings | null> = store.load();
    backend.expectOne(URL).flush(null, { status: 503, statusText: 'Unavailable' });
    expect(await loading).toBeNull();
    expect(store.loadCallState().error?.status).toBe(503);
  });

  it('ignores a read answered after the page left', async (): Promise<void> => {
    const { store, backend } = setup();
    const loading: Promise<AdminSiteSettings | null> = store.load();
    store.cancelRead();
    backend.expectOne(URL).flush(DTO);
    expect(await loading).toBeNull();
    expect(store.settings()).toBeNull();
  });
});

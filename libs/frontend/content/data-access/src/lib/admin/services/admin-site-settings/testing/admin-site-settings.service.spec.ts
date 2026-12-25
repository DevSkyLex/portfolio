import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { AdminSiteSettingsDto, SiteSettingsRequest } from '@vfortin/content-contracts';
import { firstValueFrom } from 'rxjs';
import { toAdminSiteSettings } from '@internal/content-web-data-access/lib/admin/adapters/admin-site-settings/admin-site-settings.adapter';
import type { AdminSiteSettings } from '@internal/content-web-data-access/lib/admin/models/admin-site-settings/admin-site-settings.interface';
import { AdminSiteSettingsApiService } from '@internal/content-web-data-access/lib/admin/services/admin-site-settings/admin-site-settings.service';
import {
  toSiteSettingsDraft,
  toSiteSettingsRequest,
} from '@internal/content-web-data-access/lib/admin/utils/site-settings-draft/site-settings-draft.utils';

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

describe('AdminSiteSettingsApiService', (): void => {
  let api: AdminSiteSettingsApiService;
  let backend: HttpTestingController;

  beforeEach((): void => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject<AdminSiteSettingsApiService>(AdminSiteSettingsApiService);
    backend = TestBed.inject<HttpTestingController>(HttpTestingController);
  });

  afterEach((): void => {
    backend.verify();
  });

  it('reads the document as its view model', async (): Promise<void> => {
    const read: Promise<AdminSiteSettings> = firstValueFrom(api.get());
    backend.expectOne({ method: 'GET', url: URL }).flush(DTO);
    await expect(read).resolves.toEqual(DTO);
  });

  it('revises with If-Match on the version read', async (): Promise<void> => {
    const current: AdminSiteSettings = toAdminSiteSettings(DTO);
    const body: SiteSettingsRequest = {
      ...toSiteSettingsRequest(toSiteSettingsDraft(current)),
      heroTechs: ['svelte'],
    };
    const saved: Promise<AdminSiteSettings> = firstValueFrom(api.revise(current, body));
    const request: TestRequest = backend.expectOne({ method: 'PUT', url: URL });
    expect(request.request.headers.get('if-match')).toBe('"4"');
    expect(request.request.body).toEqual(body);
    request.flush({ ...DTO, heroTechs: ['svelte'], version: 5 });
    await expect(saved).resolves.toMatchObject({ heroTechs: ['svelte'], version: 5 });
  });
});

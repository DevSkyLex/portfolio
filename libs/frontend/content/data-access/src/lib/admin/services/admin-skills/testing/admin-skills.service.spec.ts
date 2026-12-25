import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { AdminSkillsDto, SkillsRequest } from '@vfortin/content-contracts';
import { firstValueFrom } from 'rxjs';
import { toAdminSkills } from '@internal/content-web-data-access/lib/admin/adapters/admin-skills/admin-skills.adapter';
import type { AdminSkills } from '@internal/content-web-data-access/lib/admin/models/admin-skills/admin-skills.interface';
import { AdminSkillsApiService } from '@internal/content-web-data-access/lib/admin/services/admin-skills/admin-skills.service';
import {
  toSkillsDraft,
  toSkillsRequest,
} from '@internal/content-web-data-access/lib/admin/utils/skills-draft/skills-draft.utils';

/**
 * Constant URL
 *
 * @description
 * Endpoint of the API.
 *
 * @type {string}
 */
const URL: string = '/api/content/admin/skills';

/**
 * Constant DTO
 *
 * @description
 * List of one group.
 *
 * @type {AdminSkillsDto}
 */
const DTO: AdminSkillsDto = {
  groups: [
    {
      id: 'tools',
      domain: { fr: 'Outils', en: 'Tools' },
      usage: { fr: 'Maquettes.', en: 'Mockups.' },
      techs: ['figma'],
    },
  ],
  version: 4,
};

describe('AdminSkillsApiService', (): void => {
  let api: AdminSkillsApiService;
  let backend: HttpTestingController;

  beforeEach((): void => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject<AdminSkillsApiService>(AdminSkillsApiService);
    backend = TestBed.inject<HttpTestingController>(HttpTestingController);
  });

  afterEach((): void => {
    backend.verify();
  });

  it('reads the document as its view model', async (): Promise<void> => {
    const read: Promise<AdminSkills> = firstValueFrom(api.get());
    backend.expectOne({ method: 'GET', url: URL }).flush(DTO);
    await expect(read).resolves.toEqual(DTO);
  });

  it('revises with If-Match on the version read', async (): Promise<void> => {
    const current: AdminSkills = toAdminSkills(DTO);
    const body: SkillsRequest = { ...toSkillsRequest(toSkillsDraft(current)), groups: [] };
    const saved: Promise<AdminSkills> = firstValueFrom(api.revise(current, body));
    const request: TestRequest = backend.expectOne({ method: 'PUT', url: URL });
    expect(request.request.headers.get('if-match')).toBe('"4"');
    expect(request.request.body).toEqual(body);
    request.flush({ ...DTO, groups: [], version: 5 });
    await expect(saved).resolves.toMatchObject({ groups: [], version: 5 });
  });
});

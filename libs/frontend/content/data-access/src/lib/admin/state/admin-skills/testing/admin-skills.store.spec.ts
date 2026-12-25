import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { AdminSkillsDto } from '@vfortin/content-contracts';
import { toAdminSkills } from '@internal/content-web-data-access/lib/admin/adapters/admin-skills/admin-skills.adapter';
import type { AdminSkills } from '@internal/content-web-data-access/lib/admin/models/admin-skills/admin-skills.interface';
import type { SkillsDraft } from '@internal/content-web-data-access/lib/admin/models/skills-draft/skills-draft.interface';
import { AdminSkillsStore } from '@internal/content-web-data-access/lib/admin/state/admin-skills/admin-skills.store';
import { toSkillsDraft } from '@internal/content-web-data-access/lib/admin/utils/skills-draft/skills-draft.utils';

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

/**
 * Function setup
 *
 * @description
 * Creates the store and the HTTP testing backend.
 *
 * @returns {{ store: InstanceType<typeof AdminSkillsStore>; backend: HttpTestingController }} Harness.
 */
function setup(): {
  store: InstanceType<typeof AdminSkillsStore>;
  backend: HttpTestingController;
} {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), AdminSkillsStore],
  });
  return {
    store: TestBed.inject<InstanceType<typeof AdminSkillsStore>>(AdminSkillsStore),
    backend: TestBed.inject<HttpTestingController>(HttpTestingController),
  };
}

describe('AdminSkillsStore', (): void => {
  afterEach((): void => {
    TestBed.inject<HttpTestingController>(HttpTestingController).verify();
  });

  it('loads, then saves with If-Match on the version last read and last written', async (): Promise<void> => {
    const { store, backend } = setup();
    const loading: Promise<AdminSkills | null> = store.load();
    expect(store.loading()).toBe(true);
    backend.expectOne({ method: 'GET', url: URL }).flush(DTO);
    expect((await loading)?.version).toBe(4);
    expect(store.loading()).toBe(false);
    const draft: SkillsDraft = { ...toSkillsDraft(toAdminSkills(DTO)), groups: [] };
    const first: Promise<AdminSkills | null> = store.save(draft);
    expect(store.writing()).toBe(true);
    const put: TestRequest = backend.expectOne({ method: 'PUT', url: URL });
    expect(put.request.headers.get('if-match')).toBe('"4"');
    expect(put.request.body).toMatchObject({ groups: [] });
    put.flush({ ...DTO, groups: [], version: 5 });
    expect((await first)?.version).toBe(5);
    expect(store.skills()?.groups).toEqual([]);
    const second: Promise<AdminSkills | null> = store.save(draft);
    const next: TestRequest = backend.expectOne(URL);
    expect(next.request.headers.get('if-match')).toBe('"5"');
    next.flush({ ...DTO, version: 6 });
    expect((await second)?.version).toBe(6);
  });

  it('reports a 412 as a conflict and keeps the version read', async (): Promise<void> => {
    const { store, backend } = setup();
    const loading: Promise<AdminSkills | null> = store.load();
    backend.expectOne(URL).flush(DTO);
    await loading;
    const saving: Promise<AdminSkills | null> = store.save(toSkillsDraft(toAdminSkills(DTO)));
    backend
      .expectOne(URL)
      .flush(
        { code: 'content.version-mismatch', title: 'Stale' },
        { status: 412, statusText: 'Precondition Failed' },
      );
    expect(await saving).toBeNull();
    expect(store.conflict()).toBe(true);
    expect(store.skills()?.version).toBe(4);
    store.resetWriteState();
    expect(store.conflict()).toBe(false);
  });

  it('does not save before a read, and reports a failed one', async (): Promise<void> => {
    const { store, backend } = setup();
    expect(await store.save(toSkillsDraft(toAdminSkills(DTO)))).toBeNull();
    const loading: Promise<AdminSkills | null> = store.load();
    backend.expectOne(URL).flush(null, { status: 503, statusText: 'Unavailable' });
    expect(await loading).toBeNull();
    expect(store.loadCallState().error?.status).toBe(503);
  });

  it('ignores a read answered after the page left', async (): Promise<void> => {
    const { store, backend } = setup();
    const loading: Promise<AdminSkills | null> = store.load();
    store.cancelRead();
    backend.expectOne(URL).flush(DTO);
    expect(await loading).toBeNull();
    expect(store.skills()).toBeNull();
  });
});

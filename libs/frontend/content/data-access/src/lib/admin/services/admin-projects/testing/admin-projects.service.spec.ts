import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { type Observable, firstValueFrom } from 'rxjs';
import type { AdminProject } from '@internal/content-web-data-access/lib/admin/models/admin-project/admin-project.type';
import type { ProjectRevisionRequest } from '@vfortin/content-contracts';
import type { EditorialArticle } from '@vfortin/content-web-model';
import type { AdminProjectList } from '@internal/content-web-data-access/lib/admin/models/admin-project-list/admin-project-list.interface';
import { AdminProjectsApiService } from '@internal/content-web-data-access/lib/admin/services/admin-projects/admin-projects.service';

describe('AdminProjectsApiService', (): void => {
  afterEach((): void => {
    TestBed.inject(HttpTestingController).verify();
  });

  it('uses the unified article API for the lifecycle and preserves optimistic versions', (): void => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const api: AdminProjectsApiService = TestBed.inject(AdminProjectsApiService);
    const http: HttpTestingController = TestBed.inject(HttpTestingController);
    const revision: ProjectRevisionRequest = {
      title: { fr: 'Draft' },
      summary: { fr: 'Summary' },
      lead: { fr: 'Lead' },
      client: { fr: 'Personal' },
      role: { fr: 'Author' },
      place: { fr: 'Online' },
      period: { start: { year: 2026, month: null }, end: null },
      siteUrl: null,
      techs: [],
      featured: false,
      cover: null,
      article: {
        fr: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Text' }] }],
        },
      },
      seo: { title: {}, description: {}, keywords: { fr: [] } },
    };
    const operations: Observable<AdminProject | AdminProject[]>[] = [
      api.list(),
      api.get('entry'),
      api.create(revision),
      api.revise('entry', 7, revision),
      api.publish('entry', 8),
      api.unpublish('entry', 9),
    ];
    for (const operation of operations) operation.subscribe({ error: (): void => undefined });
    const requests: TestRequest[] = http.match((request) =>
      request.url.startsWith('/api/content/admin/articles'),
    );
    expect(requests).toHaveLength(6);
    expect(requests.every((request) => !request.request.params.has('kind'))).toBe(true);
    expect(requests.slice(3).map((request) => request.request.headers.get('If-Match'))).toEqual([
      '"7"',
      '"8"',
      '"9"',
    ]);
    requests.forEach((request) => request.flush({}, { status: 503, statusText: 'Unavailable' }));
  });

  it('orders, copies and deletes with the version each route expects', async (): Promise<void> => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const api: AdminProjectsApiService = TestBed.inject(AdminProjectsApiService);
    const http: HttpTestingController = TestBed.inject(HttpTestingController);
    const base: string = '/api/content/admin/articles';

    const listing: Promise<AdminProjectList> = firstValueFrom(api.versionedList());
    http.expectOne(base).flush({ version: 6, member: [], totalItems: 0 });
    await expect(listing).resolves.toEqual({ version: 6, projects: [] });
    const older: Promise<AdminProjectList> = firstValueFrom(api.versionedList());
    http.expectOne(base).flush({ member: [], totalItems: 0 });
    await expect(older).resolves.toEqual({ version: 0, projects: [] });

    const ordering: Promise<AdminProjectList> = firstValueFrom(api.reorder(6, ['b', 'a']));
    const order: TestRequest = http.expectOne(`${base}/order`);
    expect(order.request.method).toBe('PUT');
    expect(order.request.headers.get('If-Match')).toBe('"6"');
    expect(order.request.body).toEqual({ ids: ['b', 'a'] });
    order.flush({ version: 7, member: [], totalItems: 0 });
    await expect(ordering).resolves.toMatchObject({ version: 7 });

    api.duplicate('a b').subscribe({ error: (): void => undefined });
    const copy: TestRequest = http.expectOne(`${base}/a%20b/duplicate`);
    expect(copy.request.method).toBe('POST');
    expect(copy.request.headers.has('If-Match')).toBe(false);
    copy.flush({}, { status: 404, statusText: 'Not Found' });

    let deleted: boolean = false;
    api.remove('a', 3).subscribe((): void => {
      deleted = true;
    });
    const removal: TestRequest = http.expectOne(`${base}/a`);
    expect(removal.request.method).toBe('DELETE');
    expect(removal.request.headers.get('If-Match')).toBe('"3"');
    removal.flush(null, { status: 204, statusText: 'No Content' });
    expect(deleted).toBe(true);
  });

  it('reads a preview as the public page does', async (): Promise<void> => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const api: AdminProjectsApiService = TestBed.inject(AdminProjectsApiService);
    const http: HttpTestingController = TestBed.inject(HttpTestingController);
    const previewing: Promise<EditorialArticle> = firstValueFrom(api.preview('a', 'en'));
    http.expectOne('/api/content/admin/articles/a/preview?locale=en').flush({
      slug: 'draft',
      title: 'Draft',
      summary: 'Summary',
      periodLabel: '2026',
      techs: [],
      featured: false,
      lead: 'Lead',
      client: 'Client',
      role: 'Author',
      place: 'Online',
      siteUrl: null,
      cover: null,
      seo: { title: 'Draft', description: 'Summary', keywords: [] },
      taxonomy: { category: { key: 'uncategorized', label: '' }, tags: [] },
      article: {
        type: 'doc',
        content: [
          { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Part' }] },
        ],
      },
    });
    await expect(previewing).resolves.toMatchObject({
      slug: 'draft',
      taxonomy: { category: { key: 'uncategorized', label: '' }, tags: [] },
      sections: [{ id: 'part', label: 'Part', blocks: [] }],
    });
  });
});

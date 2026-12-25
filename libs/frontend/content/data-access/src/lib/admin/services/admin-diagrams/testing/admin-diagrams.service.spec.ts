import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { ArchitectureBlockDto, ArchitecturePreviewDto } from '@vfortin/content-contracts';
import { firstValueFrom } from 'rxjs';
import type { ArchitecturePreview } from '@internal/content-web-data-access/lib/admin/models/architecture-preview/architecture-preview.type';
import { AdminDiagramsApiService } from '@internal/content-web-data-access/lib/admin/services/admin-diagrams/admin-diagrams.service';

/**
 * Constant URL
 *
 * @description
 * Endpoint of the API.
 *
 * @type {string}
 */
const URL: string = '/api/content/admin/diagrams/architecture';

/**
 * Constant BLOCK
 *
 * @description
 * Laid out diagram of one node, without a description.
 *
 * @type {ArchitectureBlockDto}
 */
const BLOCK: ArchitectureBlockDto = {
  type: 'architecture',
  source: ' api: API ',
  description: '',
  width: 148,
  height: 60,
  groups: [],
  nodes: [
    { label: 'API', note: null, icon: null, shape: 'card', x: 2, y: 2, width: 144, height: 56 },
  ],
  links: [],
};

describe('AdminDiagramsApiService', (): void => {
  let api: AdminDiagramsApiService;
  let backend: HttpTestingController;

  beforeEach((): void => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject<AdminDiagramsApiService>(AdminDiagramsApiService);
    backend = TestBed.inject<HttpTestingController>(HttpTestingController);
  });

  afterEach((): void => {
    backend.verify();
  });

  it('sends the source as typed and gives the drawing of the public page', async (): Promise<void> => {
    const read: Promise<ArchitecturePreview> = firstValueFrom(
      api.previewArchitecture(BLOCK.source),
    );
    const request: TestRequest = backend.expectOne({ method: 'POST', url: URL });
    expect(request.request.body).toEqual({ source: ' api: API ' });
    const answer: ArchitecturePreviewDto = { ok: true, diagram: BLOCK };
    request.flush(answer);
    const { type: kind, ...drawing }: ArchitectureBlockDto = BLOCK;
    await expect(read).resolves.toEqual({ ok: true, diagram: { kind, ...drawing } });
  });

  it('gives the errors of a source that does not parse', async (): Promise<void> => {
    const read: Promise<ArchitecturePreview> = firstValueFrom(api.previewArchitecture('a b'));
    const answer: ArchitecturePreviewDto = {
      ok: false,
      errors: [{ line: 1, code: 'invalid-name', name: 'a b' }],
    };
    backend.expectOne({ method: 'POST', url: URL }).flush(answer);
    await expect(read).resolves.toEqual(answer);
  });
});

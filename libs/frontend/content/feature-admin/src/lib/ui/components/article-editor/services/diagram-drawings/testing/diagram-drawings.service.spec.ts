import { TestBed } from '@angular/core/testing';
import {
  AdminDiagramsApiService,
  type ArchitecturePreview,
} from '@vfortin/content-web-data-access/admin';
import mermaid, { type RenderResult } from 'mermaid';
import { NEVER, Observable, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import type { DiagramDrawing } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-drawing.type';
import type { DiagramSource } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-source.interface';
import { DiagramDrawingsService } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/services/diagram-drawings/diagram-drawings.service';
import { ARCHITECTURE } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/testing/diagram-fixtures';

vi.mock('mermaid', () => ({ default: { initialize: vi.fn(), render: vi.fn() } }));

const IMAGE: RenderResult = {
  diagramType: 'flowchart-v2',
  svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 80"><desc>Deux étapes</desc></svg>',
};

const architecture = (source: string): DiagramSource => ({ language: 'architecture', source });
const FLOW: DiagramSource = { language: 'mermaid', source: 'flowchart LR\n  a --> b' };

describe('DiagramDrawingsService', (): void => {
  let drawings: DiagramDrawingsService;
  let previewArchitecture: Mock<(source: string) => Observable<ArchitecturePreview>>;
  const draw = (
    diagram: DiagramSource,
    abort: AbortSignal = new AbortController().signal,
  ): Promise<DiagramDrawing | null> => drawings.draw(diagram, abort);

  beforeEach((): void => {
    vi.mocked(mermaid.render).mockReset().mockResolvedValue(IMAGE);
    document.documentElement.setAttribute('data-theme', 'dark');
    previewArchitecture = vi.fn((source: string): Observable<ArchitecturePreview> =>
      of<ArchitecturePreview>({ ok: true, diagram: { ...ARCHITECTURE, source } }),
    );
    TestBed.configureTestingModule({
      providers: [{ provide: AdminDiagramsApiService, useValue: { previewArchitecture } }],
    });
    drawings = TestBed.inject<DiagramDrawingsService>(DiagramDrawingsService);
  });

  afterEach((): void => {
    document.documentElement.removeAttribute('data-theme');
  });

  it('asks the content service for an architecture and keeps the answer, whatever the theme', async (): Promise<void> => {
    expect(drawings.peek(architecture('a: A'))).toBeNull();
    const drawing: DiagramDrawing | null = await draw(architecture('a: A'));
    expect(drawing).toEqual({
      state: 'drawn',
      picture: { kind: 'architecture', diagram: { ...ARCHITECTURE, source: 'a: A' } },
    });
    document.documentElement.setAttribute('data-theme', 'light');
    await vi.waitFor((): void => expect(drawings.look()).toContain('light'));
    expect(drawings.peek(architecture('a: A'))).toBe(drawing);
  });

  it('says the errors of an architecture in words', async (): Promise<void> => {
    previewArchitecture.mockReturnValue(
      of<ArchitecturePreview>({
        ok: false,
        errors: [{ line: 3, code: 'missing-label', name: 'api' }],
      }),
    );
    const drawing: DiagramDrawing | null = await draw(architecture('api:'));
    expect(drawing).toMatchObject({ state: 'broken', problems: [{ line: 3, detail: null }] });
    expect(drawings.peek(architecture('api:'))).toBe(drawing);
  });

  it('does not keep a failure that says nothing of the source', async (): Promise<void> => {
    previewArchitecture.mockReturnValue(throwError((): Error => new Error('offline')));
    await expect(draw(architecture('a: A'))).resolves.toEqual({ state: 'unreachable' });
    expect(drawings.peek(architecture('a: A'))).toBeNull();
    vi.mocked(mermaid.render).mockRejectedValue(
      new TypeError('Failed to fetch dynamically imported module: /chunk.js'),
    );
    await expect(draw(FLOW)).resolves.toEqual({ state: 'unreachable' });
  });

  it('refuses a source over the limit without sending it', async (): Promise<void> => {
    const long: string = 'a'.repeat(10_001);
    for (const language of ['architecture', 'mermaid'] as const) {
      await expect(draw({ language, source: long })).resolves.toMatchObject({
        state: 'broken',
        problems: [{ line: 1 }],
      });
    }
    expect(previewArchitecture).not.toHaveBeenCalled();
    expect(mermaid.render).not.toHaveBeenCalled();
  });

  it('cancels the request of a drawing given up', async (): Promise<void> => {
    const cancelled: Mock<() => void> = vi.fn<() => void>();
    previewArchitecture.mockReturnValue(
      new Observable<ArchitecturePreview>((): (() => void) => cancelled),
    );
    const abort: AbortController = new AbortController();
    const drawing: Promise<DiagramDrawing | null> = draw(architecture('a: A'), abort.signal);
    abort.abort();
    await expect(drawing).resolves.toBeNull();
    expect(cancelled).toHaveBeenCalled();
    previewArchitecture.mockReturnValue(NEVER);
    await expect(draw(FLOW, abort.signal)).resolves.toBeNull();
  });

  it('draws Mermaid in the colours of the page, once for each', async (): Promise<void> => {
    await expect(draw(FLOW)).resolves.toEqual({
      state: 'drawn',
      picture: {
        kind: 'mermaid',
        source: FLOW.source,
        image: {
          url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(IMAGE.svg)}`,
          width: 240,
          height: 80,
          description: 'Deux étapes',
        },
      },
    });
    document.documentElement.setAttribute('data-theme', 'light');
    await vi.waitFor((): void => expect(drawings.peek(FLOW)).toBeNull());
    await draw(FLOW);
    expect(mermaid.initialize).toHaveBeenLastCalledWith(
      expect.objectContaining({
        themeVariables: expect.objectContaining({ darkMode: false }),
      }),
    );
    document.documentElement.setAttribute('data-theme', 'dark');
    await vi.waitFor((): void => expect(drawings.look()).toContain('dark'));
    expect(drawings.peek(FLOW)?.state).toBe('drawn');
  });

  it('gives the error of Mermaid in plain words with its own message', async (): Promise<void> => {
    const message: string = 'Parse error on line 2:\n...a --> [\n------^\nExpecting text';
    vi.mocked(mermaid.render).mockRejectedValue(new Error(message));
    await expect(draw(FLOW)).resolves.toMatchObject({
      state: 'broken',
      problems: [{ line: 2, detail: message }],
    });
  });

  it('says that a header alone draws nothing', async (): Promise<void> => {
    vi.mocked(mermaid.render).mockResolvedValue({ ...IMAGE, svg: '<svg viewBox="0 0 0 0"/>' });
    await expect(draw({ language: 'mermaid', source: 'timeline' })).resolves.toMatchObject({
      state: 'broken',
      problems: [{ line: 1, detail: null }],
    });
  });

  it('forgets the drawing that served the longest ago', async (): Promise<void> => {
    for (let index: number = 0; index < 60; index += 1) await draw(architecture(`a: ${index}`));
    expect(drawings.peek(architecture('a: 0'))).not.toBeNull();
    await draw(architecture('a: 60'));
    expect(drawings.peek(architecture('a: 0'))).not.toBeNull();
    expect(drawings.peek(architecture('a: 1'))).toBeNull();
  });

  it('counts the returns of the network', (): void => {
    expect(drawings.connections()).toBe(0);
    window.dispatchEvent(new Event('online'));
    expect(drawings.connections()).toBe(1);
  });
});

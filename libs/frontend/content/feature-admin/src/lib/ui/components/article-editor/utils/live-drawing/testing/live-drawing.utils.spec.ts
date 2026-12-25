import { signal, type WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { DiagramDrawing } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-drawing.type';
import type { DiagramProblem } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-problem.interface';
import type { DiagramSource } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-source.interface';
import type { LiveDrawing } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/live-drawing.interface';
import { DiagramDrawingsService } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/services/diagram-drawings/diagram-drawings.service';
import {
  drawingOf,
  fakeDrawings,
  type FakeDrawings,
} from '@internal/content-web-feature-admin/lib/ui/components/article-editor/testing/diagram-fixtures';
import { liveDrawing } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/live-drawing/live-drawing.utils';

const codeOf = (source: string): DiagramSource => ({ language: 'architecture', source });

/** Source of the drawing on display. */
function shown(live: LiveDrawing): string | null {
  const picture: ReturnType<LiveDrawing['picture']> = live.picture();
  if (!picture) return null;
  return picture.kind === 'architecture' ? picture.diagram.source : picture.source;
}

describe('liveDrawing', (): void => {
  let drawings: FakeDrawings;
  let diagram: WritableSignal<DiagramSource>;

  /** Lets the effects run, then the time pass. */
  const wait = async (milliseconds: number): Promise<void> => {
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(milliseconds);
    TestBed.tick();
  };
  const follow = (seen?: WritableSignal<boolean>): LiveDrawing =>
    TestBed.runInInjectionContext((): LiveDrawing => liveDrawing(diagram, seen));

  beforeEach((): void => {
    vi.useFakeTimers();
    drawings = fakeDrawings((): null => null);
    diagram = signal<DiagramSource>(codeOf('a: A'));
    TestBed.configureTestingModule({
      providers: [{ provide: DiagramDrawingsService, useValue: drawings }],
    });
  });

  afterEach((): void => {
    vi.useRealTimers();
  });

  it('draws a first source at once, then the typed ones after a pause', async (): Promise<void> => {
    const live: LiveDrawing = follow();
    expect(live.state()).toBe('idle');
    TestBed.tick();
    expect(live.state()).toBe('waiting');
    await wait(0);
    expect([live.state(), shown(live)]).toEqual(['drawn', 'a: A']);
    diagram.set(codeOf('a: Ab'));
    await wait(399);
    diagram.set(codeOf('a: Abc'));
    await wait(399);
    expect(drawings.draw).toHaveBeenCalledTimes(1);
    expect([live.state(), shown(live)]).toEqual(['drawn', 'a: A']);
    await wait(1);
    expect(drawings.draw).toHaveBeenCalledTimes(2);
    expect(shown(live)).toBe('a: Abc');
  });

  it('keeps the last drawing while the source is broken, with its errors', async (): Promise<void> => {
    const live: LiveDrawing = follow();
    await wait(0);
    diagram.set(codeOf('a: A\nb!'));
    await wait(400);
    expect([live.state(), shown(live)]).toEqual(['broken', 'a: A']);
    expect(live.problems().map(({ line }: DiagramProblem): number | null => line)).toEqual([2]);
    diagram.set(codeOf('a: A\nb: B'));
    await wait(400);
    expect([live.state(), shown(live)]).toEqual(['drawn', 'a: A\nb: B']);
    expect(live.problems()).toEqual([]);
  });

  it('shows a source already drawn without waiting, as an undo gives it back', async (): Promise<void> => {
    const live: LiveDrawing = follow();
    await wait(0);
    drawings.peek.mockImplementation(drawingOf);
    diagram.set(codeOf('b: B'));
    TestBed.tick();
    expect(shown(live)).toBe('b: B');
    expect(drawings.draw).toHaveBeenCalledTimes(1);
  });

  it('draws nothing while it is far from the screen', async (): Promise<void> => {
    const seen: WritableSignal<boolean> = signal<boolean>(false);
    const live: LiveDrawing = follow(seen);
    await wait(1000);
    expect(drawings.draw).not.toHaveBeenCalled();
    expect(live.state()).toBe('idle');
    seen.set(true);
    await wait(0);
    expect(shown(live)).toBe('a: A');
  });

  it('gives up a drawing whose source changed on the way', async (): Promise<void> => {
    let answer: (drawing: DiagramDrawing) => void = (): void => undefined;
    drawings.draw.mockImplementationOnce(
      (): Promise<DiagramDrawing> =>
        new Promise<DiagramDrawing>((resolve: (drawing: DiagramDrawing) => void): void => {
          answer = resolve;
        }),
    );
    const live: LiveDrawing = follow();
    await wait(0);
    const abort: AbortSignal | undefined = drawings.draw.mock.lastCall?.[1];
    expect(abort?.aborted).toBe(false);
    diagram.set(codeOf('b: B'));
    TestBed.tick();
    expect(abort?.aborted).toBe(true);
    answer(drawingOf(codeOf('a: A')));
    await wait(0);
    expect(shown(live)).toBeNull();
    await wait(400);
    expect(shown(live)).toBe('b: B');
  });

  it('draws again when asked to, and by itself when the network is back', async (): Promise<void> => {
    drawings.draw.mockResolvedValue({ state: 'unreachable' });
    const live: LiveDrawing = follow();
    await wait(0);
    expect(live.state()).toBe('unreachable');
    live.retry();
    expect(live.state()).toBe('waiting');
    await wait(0);
    expect(live.state()).toBe('unreachable');
    drawings.draw.mockImplementation((source: DiagramSource): Promise<DiagramDrawing> =>
      Promise.resolve(drawingOf(source)),
    );
    drawings.connections.set(1);
    await wait(0);
    expect(live.state()).toBe('drawn');
    expect(drawings.draw).toHaveBeenCalledTimes(3);
  });

  it('has nothing to show for an empty source', async (): Promise<void> => {
    const live: LiveDrawing = follow();
    await wait(0);
    diagram.set(codeOf(' \n'));
    TestBed.tick();
    expect([live.state(), shown(live)]).toEqual(['idle', null]);
    // The pause is for the typing: what is pasted in an empty source is drawn at once.
    diagram.set(codeOf('b: B'));
    await wait(0);
    expect(shown(live)).toBe('b: B');
  });
});

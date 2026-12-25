import { effect, inject, signal, untracked, type Signal, type WritableSignal } from '@angular/core';
import type { DiagramDrawing } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-drawing.type';
import type { DiagramPicture } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-picture.type';
import type { DiagramProblem } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-problem.interface';
import type { DiagramSource } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-source.interface';
import type { LiveDrawing } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/live-drawing.interface';
import { DiagramDrawingsService } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/services/diagram-drawings/diagram-drawings.service';

/** Rest of the typing, in milliseconds, after which a source is drawn. */
const PAUSE: number = 400;

/**
 * Function liveDrawing
 *
 * @description
 * Draws a source as it is written, once its author pauses. What is on display changes only when the new answer is there, so
 * that nothing blinks; a source already drawn, as an undo gives back, is shown at once. To call in an injection context.
 *
 * @param {Signal<DiagramSource>} diagram - Source to draw.
 * @param {Signal<boolean>} [seen] - Whether someone may see the drawing; a new one waits until then.
 *
 * @returns {LiveDrawing} Drawing on display and state of the source.
 */
export function liveDrawing(
  diagram: Signal<DiagramSource>,
  seen: Signal<boolean> = signal<boolean>(true),
): LiveDrawing {
  const drawings: DiagramDrawingsService = inject<DiagramDrawingsService>(DiagramDrawingsService);
  const picture: WritableSignal<DiagramPicture | null> = signal<DiagramPicture | null>(null);
  const state: WritableSignal<ReturnType<LiveDrawing['state']>> =
    signal<ReturnType<LiveDrawing['state']>>('idle');
  const problems: WritableSignal<readonly DiagramProblem[]> = signal<readonly DiagramProblem[]>([]);
  const attempt: WritableSignal<number> = signal<number>(0);
  /** Last source asked for: the pause is for the typing, not for the first drawing, the theme nor a new try. */
  let asked: string | null = null;

  const show = (drawing: DiagramDrawing): void => {
    if (drawing.state === 'drawn') picture.set(drawing.picture);
    problems.set(drawing.state === 'broken' ? drawing.problems : []);
    state.set(drawing.state);
  };

  effect((onCleanup: (cleanup: () => void) => void): void => {
    const wanted: DiagramSource = diagram();
    const visible: boolean = seen();
    drawings.look();
    drawings.connections();
    attempt();
    untracked((): void => {
      if (!wanted.source.trim()) {
        asked = null;
        picture.set(null);
        problems.set([]);
        state.set('idle');
        return;
      }
      const known: DiagramDrawing | null = drawings.peek(wanted);
      if (!known && !visible) return;
      const typed: boolean = asked !== null && asked !== wanted.source;
      asked = wanted.source;
      if (known) {
        show(known);
        return;
      }
      if (state() === 'idle') state.set('waiting');
      const abort: AbortController = new AbortController();
      const draw = async (): Promise<void> => {
        const drawing: DiagramDrawing | null = await drawings.draw(wanted, abort.signal);
        if (drawing && !abort.signal.aborted) show(drawing);
      };
      const timer: ReturnType<typeof setTimeout> = setTimeout(
        (): void => void draw(),
        typed ? PAUSE : 0,
      );
      onCleanup((): void => {
        clearTimeout(timer);
        abort.abort();
      });
    });
  });

  return {
    picture: picture.asReadonly(),
    state: state.asReadonly(),
    problems: problems.asReadonly(),
    retry: (): void => {
      state.set('waiting');
      attempt.update((count: number): number => count + 1);
    },
  };
}

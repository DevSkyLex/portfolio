import { signal, type WritableSignal } from '@angular/core';
import type { ArticleArchitecture } from '@vfortin/content-web-data-access/admin';
import type { Mock } from 'vitest';
import type { DiagramDrawing } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-drawing.type';
import type { DiagramSource } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-source.interface';

/** Drawing of an architecture of two elements, described. */
export const ARCHITECTURE: ArticleArchitecture = {
  kind: 'architecture',
  source: 'site: Site\napi: API\nsite -> api: HTTPS',
  description: 'Le site appelle l’API.',
  width: 320,
  height: 64,
  groups: [],
  nodes: [
    { label: 'Site', note: null, icon: null, shape: 'card', x: 4, y: 4, width: 112, height: 56 },
    { label: 'API', note: null, icon: null, shape: 'card', x: 204, y: 4, width: 112, height: 56 },
  ],
  links: [
    {
      points: [
        [116, 32],
        [204, 32],
      ],
      label: null,
      style: 'solid',
      ends: 'to',
      from: 'Site',
      to: 'API',
    },
  ],
};

/**
 * Function wordsOf
 *
 * @description
 * Text of an element as it is read: every space, no-break ones included, counts for one.
 *
 * @param {Element | null | undefined} element - Element read.
 *
 * @returns {string} Text, empty without an element.
 */
export const wordsOf = (element: Element | null | undefined): string =>
  element?.textContent?.replaceAll(/\s+/g, ' ').trim() ?? '';

type Peek = (diagram: DiagramSource) => DiagramDrawing | null;
type Draw = (diagram: DiagramSource, abort: AbortSignal) => Promise<DiagramDrawing | null>;

/** What `DiagramDrawingsService` answers in a spec that draws nothing. */
export interface FakeDrawings {
  readonly look: WritableSignal<string>;
  readonly connections: WritableSignal<number>;
  readonly peek: Mock<Peek>;
  readonly draw: Mock<Draw>;
}

/**
 * Function drawingOf
 *
 * @description
 * Drawing of a source as a spec needs it: a line that holds `!` is an error, an architecture takes its description from its
 * line, and a Mermaid drawing has none.
 *
 * @param {DiagramSource} diagram - Language and source.
 *
 * @returns {DiagramDrawing} Drawing or errors.
 */
export function drawingOf({ language, source }: DiagramSource): DiagramDrawing {
  const lines: readonly string[] = source.split('\n');
  const problems: readonly number[] = lines.flatMap((line: string, index: number): number[] =>
    line.includes('!') ? [index + 1] : [],
  );
  if (problems.length > 0) {
    return {
      state: 'broken',
      problems: problems.map((line: number) => ({
        line,
        text: `« ${lines[line - 1]?.trim()} » n’est pas compris.`,
        detail: language === 'mermaid' ? 'Parse error' : null,
      })),
    };
  }
  if (language === 'mermaid') {
    const image: { url: string; width: number; height: number; description: string } = {
      url: `data:image/svg+xml,${encodeURIComponent(source)}`,
      width: 240,
      height: 80,
      description: '',
    };
    return { state: 'drawn', picture: { kind: 'mermaid', image, source } };
  }
  const description: string = /^description: *(.*)$/m.exec(source)?.[1] ?? '';
  return {
    state: 'drawn',
    picture: { kind: 'architecture', diagram: { ...ARCHITECTURE, source, description } },
  };
}

/**
 * Function fakeDrawings
 *
 * @description
 * Service whose drawings are all known, so that nothing waits.
 *
 * @param {(diagram: DiagramSource) => DiagramDrawing | null} known - Drawing of each source, `null` for one still unknown.
 *
 * @returns {FakeDrawings} Fake of `DiagramDrawingsService`.
 */
export function fakeDrawings(
  known: (diagram: DiagramSource) => DiagramDrawing | null = drawingOf,
): FakeDrawings {
  return {
    look: signal<string>('dark'),
    connections: signal<number>(0),
    peek: vi.fn<Peek>(known),
    draw: vi.fn<Draw>((diagram: DiagramSource): Promise<DiagramDrawing | null> =>
      Promise.resolve(drawingOf(diagram)),
    ),
  };
}

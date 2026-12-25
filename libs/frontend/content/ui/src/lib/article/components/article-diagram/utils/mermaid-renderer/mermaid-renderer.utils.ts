import mermaid, { type RenderResult } from 'mermaid';
import { drawingFont } from '@internal/content-web-ui/lib/article/components/article-diagram/utils/drawing-font/drawing-font.utils';
import { mermaidTheme } from '@internal/content-web-ui/lib/article/components/article-diagram/utils/mermaid-theme/mermaid-theme.utils';
import type { DrawingFont } from '@internal/content-web-ui/lib/article/components/article-diagram/models/drawing-font/drawing-font.interface';
import type { RenderedDiagram } from '@internal/content-web-ui/lib/article/components/article-diagram/models/rendered-diagram/rendered-diagram.interface';

const MAX_SOURCE_LENGTH: number = 10_000;

let nextId: number = 0;

// Mermaid's site configuration is shared. Finish a render before initializing the next palette.
let renderQueue: Promise<void> = Promise.resolve();

/** Queues a diagram only while its block and theme are current. */
export function drawMermaid(
  document: Document,
  source: string,
  dark: boolean,
  abort: AbortSignal,
): Promise<RenderedDiagram | null> {
  const render: Promise<RenderedDiagram | null> = renderQueue.then(async () => {
    if (abort.aborted || source.length > MAX_SOURCE_LENGTH) return null;
    return renderImage(document, source, dark);
  });
  renderQueue = render.then(
    (): void => undefined,
    (): void => undefined,
  );
  return render;
}

async function renderImage(
  document: Document,
  source: string,
  dark: boolean,
): Promise<RenderedDiagram | null> {
  const tokens: CSSStyleDeclaration = getComputedStyle(document.documentElement);
  const token = (name: string): string => tokens.getPropertyValue(name).trim();
  // An SVG inside an `<img>` has a root of its own: a size in rem would be measured with the text size of the reader and
  // drawn without it. The drawing keeps its measures, and the viewer gives its image the size of the text (D60).
  const size: number = (Number.parseFloat(token('--text-control')) || 0.9375) * 16;
  const font: DrawingFont = await drawingFont(document);
  const boxed: boolean = /^\s*box\b/m.test(source);
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    suppressErrorRendering: true,
    maxTextSize: MAX_SOURCE_LENGTH,
    maxEdges: 200,
    htmlLabels: false,
    secure: [
      'secure',
      'securityLevel',
      'startOnLoad',
      'maxTextSize',
      'maxEdges',
      'suppressErrorRendering',
      'htmlLabels',
      'flowchart',
      'dompurifyConfig',
      'theme',
      'look',
      'themeVariables',
      'themeCSS',
      'fontFamily',
      'altFontFamily',
    ],
    theme: 'base',
    // The default Neo look adds gradient borders and shadow filters to rectangular nodes.
    look: 'classic',
    fontFamily: font.family,
    // The one of the theme only reaches the drawings made of nodes: a sequence reads its own here, 16 px without it.
    fontSize: size,
    // Long labels wrap: a narrow drawing keeps its text near its own size once fitted to the frame.
    flowchart: {
      curve: 'rounded',
      minNodeWidth: 80,
      nodeSpacing: 16,
      padding: 8,
      rankSpacing: 40,
      wrappingWidth: 110,
    },
    sequence: {
      wrap: true,
      // Without a padding, the lines of a wrapped message overlap. It is also the room beside the name of an actor.
      wrapPadding: 8,
      // A name as long as « Authentification » stays whole: a longer word is cut with a hyphen.
      width: 134,
      // The weight that the theme draws the names with: measured lighter, they reach the edges of their box.
      actorFontWeight: 500,
      // Three participants fit the narrowest phones, at the smallest scale of the viewer, which has its own room around the
      // drawing. The frame of a box stands outside its actors: it needs its room at the sides, and two frames side by side
      // then share one edge.
      actorMargin: boxed ? 30 : 16,
      diagramMarginX: boxed ? 24 : 2,
      // The names under the last row of actors are cut without it.
      bottomMarginAdj: 10,
    },
    // The bars take the width of an article, not the one of the window, which would shrink their text.
    gantt: {
      useWidth: 860,
      fontSize: 13,
      sectionFontSize: 13,
      barHeight: 28,
      barGap: 8,
      topPadding: 56,
      leftPadding: 96,
      axisFormat: document.documentElement.lang === 'en' ? '%b %d' : '%d/%m',
    },
    sankey: { linkColor: token('--border-strong'), useMaxWidth: false },
    // A minimum width leaves the name of a short state at the left of its box. A name of two or three words stays on one
    // line: the states mostly stand one under the other.
    state: { minNodeWidth: 0, wrappingWidth: 160 },
    ...mermaidTheme(token, dark, size),
  });

  // Mermaid measures SVG text during layout, so the temporary tree must be attached.
  const stage: HTMLDivElement = document.createElement('div');
  stage.inert = true;
  stage.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none';
  document.body.append(stage);
  try {
    const { svg }: RenderResult = await mermaid.render(
      `_article-mermaid-${++nextId}`,
      source,
      stage,
    );
    const root: Element = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
    const [, , width = 0, height = 0] = (root.getAttribute('viewBox') ?? '')
      .split(/[\s,]+/)
      .map(Number);
    if (!(width > 0 && height > 0 && Number.isFinite(width) && Number.isFinite(height)))
      return null;
    const description: string =
      root.querySelector('desc')?.textContent?.trim() ||
      root.querySelector('title')?.textContent?.trim() ||
      '';
    const drawing: string = font.rule
      ? svg.replace('>', (end: string): string => `${end}<style>${font.rule}</style>`)
      : svg;
    // SVG stays in the browser's image context so diagram markup cannot become interactive.
    return {
      url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(drawing)}`,
      width: Math.ceil(width),
      height: Math.ceil(height),
      description,
    };
  } finally {
    stage.remove();
  }
}

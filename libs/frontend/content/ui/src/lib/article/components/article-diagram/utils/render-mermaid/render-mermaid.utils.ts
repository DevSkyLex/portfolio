import type { RenderedDiagram } from '@internal/content-web-ui/lib/article/components/article-diagram/models/rendered-diagram/rendered-diagram.interface';

/**
 * Function renderMermaid
 *
 * @description
 * Draws a Mermaid source as the public page shows it, in the colours of the active theme. The library is
 * loaded on the first call, and the diagrams are drawn one after the other.
 *
 * @param {Document} document - Page whose theme gives the colours.
 * @param {string} source - Mermaid source.
 * @param {boolean} dark - Whether the page has its dark theme.
 * @param {AbortSignal} abort - Gives up a drawing that waits for its turn.
 *
 * @returns {Promise<RenderedDiagram | null>} Image, or `null` when it was given up or its source is too long.
 * Rejects when Mermaid refuses the source.
 */
export async function renderMermaid(
  document: Document,
  source: string,
  dark: boolean,
  abort: AbortSignal,
): Promise<RenderedDiagram | null> {
  const { drawMermaid } =
    await import('@internal/content-web-ui/lib/article/components/article-diagram/utils/mermaid-renderer/mermaid-renderer.utils');
  return drawMermaid(document, source, dark, abort);
}

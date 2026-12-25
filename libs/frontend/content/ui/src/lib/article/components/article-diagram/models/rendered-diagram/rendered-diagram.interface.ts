import type { DiagramSize } from '@internal/content-web-ui/lib/article/components/article-diagram/models/diagram-size/diagram-size.interface';

/**
 * Interface RenderedDiagram
 * @interface RenderedDiagram
 *
 * @description
 * Static image of a Mermaid diagram at its own size.
 */
export interface RenderedDiagram extends DiagramSize {
  /** SVG as a data URL. */
  readonly url: string;
  /** Title or description written by the author, empty without one. */
  readonly description: string;
}

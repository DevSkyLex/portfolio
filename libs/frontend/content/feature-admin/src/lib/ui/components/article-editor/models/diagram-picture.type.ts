import type { ArticleArchitecture } from '@vfortin/content-web-data-access/admin';
import type { RenderedDiagram } from '@vfortin/content-web-ui';

/**
 * Type DiagramPicture
 * @type DiagramPicture
 *
 * @description
 * Diagram as the public page draws it: an architecture laid out by the content service, or the image of a Mermaid
 * source with that source.
 */
export type DiagramPicture =
  | { readonly kind: 'architecture'; readonly diagram: ArticleArchitecture }
  | { readonly kind: 'mermaid'; readonly image: RenderedDiagram; readonly source: string };

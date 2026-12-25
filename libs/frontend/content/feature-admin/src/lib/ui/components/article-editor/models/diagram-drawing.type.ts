import type { DiagramPicture } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-picture.type';
import type { DiagramProblem } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-problem.interface';

/**
 * Type DiagramDrawing
 * @type DiagramDrawing
 *
 * @description
 * What drawing a source gives: its picture, what is wrong in it, or nothing because the service or the drawing library
 * does not answer.
 */
export type DiagramDrawing =
  | { readonly state: 'drawn'; readonly picture: DiagramPicture }
  | { readonly state: 'broken'; readonly problems: readonly DiagramProblem[] }
  | { readonly state: 'unreachable' };

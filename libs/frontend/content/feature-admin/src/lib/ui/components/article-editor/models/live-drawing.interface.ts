import type { Signal } from '@angular/core';
import type { DiagramPicture } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-picture.type';
import type { DiagramProblem } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-problem.interface';

/**
 * Interface LiveDrawing
 * @interface LiveDrawing
 *
 * @description
 * Drawing that follows a source being written.
 */
export interface LiveDrawing {
  // #region Properties
  /**
   * Property picture
   * @readonly
   *
   * @description
   * Last drawing that succeeded: it stays while the source is broken or redrawn.
   *
   * @type {Signal<DiagramPicture | null>}
   */
  readonly picture: Signal<DiagramPicture | null>;

  /**
   * Property state
   * @readonly
   *
   * @description
   * What became of the last source drawn: `idle` without a source, `waiting` before a first answer, `unreachable` when
   * neither the source nor the drawing could be judged.
   *
   * @type {Signal<'idle' | 'waiting' | 'drawn' | 'broken' | 'unreachable'>}
   */
  readonly state: Signal<'idle' | 'waiting' | 'drawn' | 'broken' | 'unreachable'>;

  /**
   * Property problems
   * @readonly
   *
   * @description
   * Errors of a broken source, in line order; empty otherwise.
   *
   * @type {Signal<readonly DiagramProblem[]>}
   */
  readonly problems: Signal<readonly DiagramProblem[]>;
  // #endregion

  // #region Methods
  /**
   * Method retry
   *
   * @description
   * Draws the source again at once.
   */
  retry(): void;
  // #endregion
}

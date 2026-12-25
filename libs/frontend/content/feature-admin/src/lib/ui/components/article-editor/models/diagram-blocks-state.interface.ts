import type { DecorationSet } from '@tiptap/pm/view';
import type { TrackedDiagram } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/tracked-diagram.interface';

/**
 * Interface DiagramBlocksState
 * @interface DiagramBlocksState
 *
 * @description
 * What the editor knows of the diagrams of its document.
 */
export interface DiagramBlocksState {
  // #region Properties
  /**
   * Property blocks
   * @readonly
   *
   * @description
   * Diagrams, in document order.
   *
   * @type {readonly TrackedDiagram[]}
   */
  readonly blocks: readonly TrackedDiagram[];

  /**
   * Property entered
   * @readonly
   *
   * @description
   * Whether the text had the focus once: before, the caret stands at its start without anyone having put it there.
   *
   * @type {boolean}
   */
  readonly entered: boolean;

  /**
   * Property decorations
   * @readonly
   *
   * @description
   * Drawings under the code, and the folded code.
   *
   * @type {DecorationSet}
   */
  readonly decorations: DecorationSet;
  // #endregion
}

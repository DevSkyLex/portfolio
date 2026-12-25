import type { Node as ProseMirrorNode } from '@tiptap/pm/model';

/**
 * Interface TrackedDiagram
 * @interface TrackedDiagram
 *
 * @description
 * Diagram of the document followed through the changes of the text.
 */
export interface TrackedDiagram {
  // #region Properties
  /**
   * Property id
   * @readonly
   *
   * @description
   * Number that stays the same while the block moves or changes, never stored.
   *
   * @type {number}
   */
  readonly id: number;

  /**
   * Property pos
   * @readonly
   *
   * @description
   * Position before the block.
   *
   * @type {number}
   */
  readonly pos: number;

  /**
   * Property node
   * @readonly
   *
   * @description
   * Code block that holds the source.
   *
   * @type {ProseMirrorNode}
   */
  readonly node: ProseMirrorNode;

  /**
   * Property open
   * @readonly
   *
   * @description
   * Whether a long source is wholly shown.
   *
   * @type {boolean}
   */
  readonly open: boolean;
  // #endregion
}

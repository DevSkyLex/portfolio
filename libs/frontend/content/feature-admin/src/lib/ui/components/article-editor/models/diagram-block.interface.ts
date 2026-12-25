import type { DiagramSource } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-source.interface';

/**
 * Interface DiagramBlock
 * @interface DiagramBlock
 *
 * @description
 * Diagram of the article as the part under its code reads it.
 */
export interface DiagramBlock extends DiagramSource {
  // #region Properties
  /**
   * Property id
   * @readonly
   *
   * @description
   * Number of the block in its editor.
   *
   * @type {number}
   */
  readonly id: number;

  /**
   * Property lines
   * @readonly
   *
   * @description
   * Number of lines of the source.
   *
   * @type {number}
   */
  readonly lines: number;

  /**
   * Property foldable
   * @readonly
   *
   * @description
   * Whether the source is long enough to be folded.
   *
   * @type {boolean}
   */
  readonly foldable: boolean;

  /**
   * Property open
   * @readonly
   *
   * @description
   * Whether a foldable source is wholly shown.
   *
   * @type {boolean}
   */
  readonly open: boolean;
  // #endregion
}

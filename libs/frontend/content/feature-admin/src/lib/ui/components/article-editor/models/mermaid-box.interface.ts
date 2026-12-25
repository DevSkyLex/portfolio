import type { MermaidColour } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/mermaid-colour.type';

/**
 * Interface MermaidBox
 * @interface MermaidBox
 *
 * @description
 * Box of a Mermaid source that the caret designates, and where its colour is written.
 */
export interface MermaidBox {
  // #region Properties
  /**
   * Property name
   * @readonly
   *
   * @description
   * Name of the box in the source.
   *
   * @type {string}
   */
  readonly name: string;

  /**
   * Property colour
   * @readonly
   *
   * @description
   * Its colour, `null` without one or with a class of the author.
   *
   * @type {MermaidColour | null}
   */
  readonly colour: MermaidColour | null;

  /**
   * Property from
   * @readonly
   *
   * @description
   * Offset where its class starts, or would go.
   *
   * @type {number}
   */
  readonly from: number;

  /**
   * Property to
   * @readonly
   *
   * @description
   * End of its class, equal to `from` without one.
   *
   * @type {number}
   */
  readonly to: number;

  /**
   * Property lead
   * @readonly
   *
   * @description
   * Text to write before the class: a new line naming the box where its own line accepts none, else empty.
   *
   * @type {string}
   */
  readonly lead: string;
  // #endregion
}

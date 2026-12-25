/**
 * Interface ArchitectureRoute
 * @interface ArchitectureRoute
 *
 * @description
 * Drawing of one link: SVG path data in the coordinates of the diagram, and the cards at its ends.
 */
export interface ArchitectureRoute {
  /** Line with rounded corners, which stops inside its arrow heads. */
  readonly line: string;
  /** Closed triangles, empty for a link without an arrow. */
  readonly heads: string;
  /** Indexes of the cards that the link touches; an end on a group has none. */
  readonly nodes: readonly number[];
}

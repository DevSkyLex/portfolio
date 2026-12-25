/**
 * Interface DiagramSize
 * @interface DiagramSize
 *
 * @description
 * Own size of a drawing, in CSS pixels at the default text size: the page shows it in `rem`, so that it
 * follows the text size of the reader (D60).
 */
export interface DiagramSize {
  readonly width: number;
  readonly height: number;
}

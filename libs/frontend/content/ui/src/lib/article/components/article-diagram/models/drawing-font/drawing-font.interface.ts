/**
 * Interface DrawingFont
 * @interface DrawingFont
 *
 * @description
 * Font of the labels of a drawing that is shown as an image.
 */
export interface DrawingFont {
  /**
   * Property family
   * @readonly
   *
   * @description
   * `font-family` of the labels, in the page that measures them and in the image that draws them.
   *
   * @type {string}
   */
  readonly family: string;

  /**
   * Property rule
   * @readonly
   *
   * @description
   * `@font-face` rule that the image carries, empty for a font of the device.
   *
   * @type {string}
   */
  readonly rule: string;
}

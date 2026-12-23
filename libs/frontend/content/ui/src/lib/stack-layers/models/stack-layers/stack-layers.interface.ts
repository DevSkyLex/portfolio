/**
 * Interface StackLayers
 * @interface StackLayers
 *
 * @description
 * Technology of each layer of a fullstack application, for the drawing of the about section.
 */
export interface StackLayers {
  // #region Properties
  /**
   * Property face
   * @readonly
   *
   * @description
   * Technology of the web interface, or of the mobile application without a web interface.
   *
   * @type {string}
   */
  readonly face: string;

  /**
   * Property api
   * @readonly
   *
   * @description
   * Technology of the API, whose logo stands on the middle sheet.
   *
   * @type {string}
   */
  readonly api: string;

  /**
   * Property database
   * @readonly
   *
   * @description
   * Technology of the database.
   *
   * @type {string}
   */
  readonly database: string;
  // #endregion
}

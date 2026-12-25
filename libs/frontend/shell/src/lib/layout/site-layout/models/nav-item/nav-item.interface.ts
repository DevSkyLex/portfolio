/**
 * Interface NavItem
 * @interface NavItem
 *
 * @description
 * Site navigation link and its associated home section.
 */
export interface NavItem {
  // #region Properties
  /**
   * Property fragment
   * @readonly
   *
   * @description
   * Home section element ID, the link's fragment and the scroll spy's target.
   *
   * @type {string}
   */
  readonly fragment: string;

  /**
   * Property label
   * @readonly
   *
   * @description
   * Localized text rendered for this navigation item.
   *
   * @type {string}
   */
  readonly label: string;
  // #endregion
}

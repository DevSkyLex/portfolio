/**
 * Interface SeoPage
 * @interface SeoPage
 *
 * @description
 * Page of the public site in the « Pages les plus vues » list, named as a reader knows it.
 */
export interface SeoPage {
  // #region Properties
  /**
   * Property key
   * @readonly
   *
   * @description
   * Language and path shared by every address of the page (`/`, `/fr` and `/fr/` are one page).
   */
  readonly key: string;

  /**
   * Property name
   * @readonly
   *
   * @description
   * Title of the article or name of the page, its path when neither is known; the English version
   * says so.
   */
  readonly name: string;

  /**
   * Property views
   * @readonly
   *
   * @description
   * Views of all its addresses.
   */
  readonly views: number;
  // #endregion
}

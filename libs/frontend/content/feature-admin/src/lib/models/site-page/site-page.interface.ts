/**
 * Type SitePageKey
 * @type SitePageKey
 *
 * @description
 * Pages of the site whose search title and description the owner may write.
 */
export type SitePageKey = 'home' | 'articles' | 'faq' | 'notice' | 'privacy';

/**
 * Interface SitePage
 * @interface SitePage
 *
 * @description
 * One page of the site in the list of the « Référencement » tab.
 */
export interface SitePage {
  // #region Properties
  /**
   * Property key
   * @readonly
   *
   * @description
   * Name of the page in the keys of its texts (`seo.<key>.title`).
   *
   * @type {SitePageKey}
   */
  readonly key: SitePageKey;

  /**
   * Property name
   * @readonly
   *
   * @description
   * Name of the page in the administration.
   *
   * @type {string}
   */
  readonly name: string;

  /**
   * Property path
   * @readonly
   *
   * @description
   * Address after the language, empty for the home page.
   *
   * @type {string}
   */
  readonly path: string;
  // #endregion
}

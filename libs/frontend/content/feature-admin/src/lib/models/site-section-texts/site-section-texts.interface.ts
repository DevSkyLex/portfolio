import type { BilingualText } from '@vfortin/content-web-data-access/admin';

/**
 * Interface SiteSectionTexts
 * @interface SiteSectionTexts
 *
 * @description
 * Texts the site gives a section of the home page while its owner has written none.
 */
export interface SiteSectionTexts {
  // #region Properties
  /**
   * Property title
   * @readonly
   *
   * @description
   * Heading of the section.
   *
   * @type {Readonly<BilingualText>}
   */
  readonly title: Readonly<BilingualText>;

  /**
   * Property menu
   * @readonly
   *
   * @description
   * Name of the section in the navigation.
   *
   * @type {Readonly<BilingualText>}
   */
  readonly menu: Readonly<BilingualText>;

  /**
   * Property intro
   * @readonly
   *
   * @description
   * Sentence under the heading; only the contact has one of its own.
   *
   * @type {Readonly<BilingualText> | null}
   */
  readonly intro: Readonly<BilingualText> | null;

  /**
   * Property link
   * @readonly
   *
   * @description
   * Text of the link to the page that lists everything, for the sections that have one.
   *
   * @type {Readonly<BilingualText> | null}
   */
  readonly link: Readonly<BilingualText> | null;
  // #endregion
}

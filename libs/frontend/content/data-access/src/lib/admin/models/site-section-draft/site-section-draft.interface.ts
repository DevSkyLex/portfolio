import type { SiteSectionKey } from '@vfortin/content-web-model';
import type { BilingualText } from '@internal/content-web-data-access/lib/admin/models/bilingual-text/bilingual-text.interface';

/**
 * Interface SiteSectionDraft
 * @interface SiteSectionDraft
 *
 * @description
 * Form values of one section; a text left empty in both languages keeps the text of the site.
 */
export interface SiteSectionDraft {
  // #region Properties
  /**
   * Property key
   *
   * @description
   * Section.
   *
   * @type {SiteSectionKey}
   */
  key: SiteSectionKey;

  /**
   * Property visible
   *
   * @description
   * Whether the site shows the section.
   *
   * @type {boolean}
   */
  visible: boolean;

  /**
   * Property title
   *
   * @description
   * Heading per language.
   *
   * @type {BilingualText}
   */
  title: BilingualText;

  /**
   * Property menu
   *
   * @description
   * Name in the menu per language.
   *
   * @type {BilingualText}
   */
  menu: BilingualText;

  /**
   * Property intro
   *
   * @description
   * Line under the heading per language.
   *
   * @type {BilingualText}
   */
  intro: BilingualText;

  /**
   * Property link
   *
   * @description
   * Link text per language.
   *
   * @type {BilingualText}
   */
  link: BilingualText;
  // #endregion
}

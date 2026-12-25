import type { SiteSectionKey } from '@vfortin/content-web-model';
import type { BilingualText } from '@internal/content-web-data-access/lib/admin/models/bilingual-text/bilingual-text.interface';

/**
 * Interface AdminSiteSection
 * @interface AdminSiteSection
 *
 * @description
 * One section of the home page as the administration reads it; a `null` text leaves the text of the site.
 */
export interface AdminSiteSection {
  // #region Properties
  /**
   * Property key
   * @readonly
   *
   * @description
   * Section.
   *
   * @type {SiteSectionKey}
   */
  readonly key: SiteSectionKey;

  /**
   * Property visible
   * @readonly
   *
   * @description
   * Whether the site shows the section.
   *
   * @type {boolean}
   */
  readonly visible: boolean;

  /**
   * Property title
   * @readonly
   *
   * @description
   * Heading in both languages.
   *
   * @type {Readonly<BilingualText> | null}
   */
  readonly title: Readonly<BilingualText> | null;

  /**
   * Property menu
   * @readonly
   *
   * @description
   * Name in the menu in both languages.
   *
   * @type {Readonly<BilingualText> | null}
   */
  readonly menu: Readonly<BilingualText> | null;

  /**
   * Property intro
   * @readonly
   *
   * @description
   * Line under the heading in both languages.
   *
   * @type {Readonly<BilingualText> | null}
   */
  readonly intro: Readonly<BilingualText> | null;

  /**
   * Property link
   * @readonly
   *
   * @description
   * Text of the link to the whole list, on the projects and the FAQ only.
   *
   * @type {Readonly<BilingualText> | null}
   */
  readonly link: Readonly<BilingualText> | null;
  // #endregion
}

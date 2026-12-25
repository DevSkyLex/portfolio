import type { SiteCopyKey } from '@vfortin/content-web-model';
import type { BilingualText } from '@internal/content-web-data-access/lib/admin/models/bilingual-text/bilingual-text.interface';
import type { SiteSectionDraft } from '@internal/content-web-data-access/lib/admin/models/site-section-draft/site-section-draft.interface';

/**
 * Interface SiteSettingsDraft
 * @interface SiteSettingsDraft
 *
 * @description
 * Form values of the site settings; an empty text keeps the text of the site.
 */
export interface SiteSettingsDraft {
  // #region Properties
  /**
   * Property sections
   *
   * @description
   * Sections in the order of the page.
   *
   * @type {SiteSectionDraft[]}
   */
  sections: SiteSectionDraft[];

  /**
   * Property copy
   *
   * @description
   * Every replaceable text per language, empty when not replaced.
   *
   * @type {Record<SiteCopyKey, BilingualText>}
   */
  copy: Record<SiteCopyKey, BilingualText>;

  /**
   * Property heroTechs
   *
   * @description
   * Technology keys of the hero.
   *
   * @type {string[]}
   */
  heroTechs: string[];

  /**
   * Property socialImage
   *
   * @description
   * Identifier of the social card image, or an empty string without one.
   *
   * @type {string}
   */
  socialImage: string;

  /**
   * Property cv
   *
   * @description
   * Identifier of the PDF of the CV per language, or an empty string without one.
   *
   * @type {{ fr: string; en: string }}
   */
  cv: { fr: string; en: string };

  /**
   * Property availability
   *
   * @description
   * Availability line per language, empty without one.
   *
   * @type {BilingualText}
   */
  availability: BilingualText;

  /**
   * Property availableUntil
   *
   * @description
   * Last day of the availability (`YYYY-MM-DD`), or an empty string without end.
   *
   * @type {string}
   */
  availableUntil: string;
  // #endregion
}

import type { SiteCopyKey } from '@vfortin/content-web-model';
import type { AdminMedia } from '@internal/content-web-data-access/lib/admin/models/admin-media/admin-media.interface';
import type { AdminSiteSection } from '@internal/content-web-data-access/lib/admin/models/admin-site-section/admin-site-section.interface';
import type { BilingualText } from '@internal/content-web-data-access/lib/admin/models/bilingual-text/bilingual-text.interface';

/**
 * Interface AdminSiteSettings
 * @interface AdminSiteSettings
 *
 * @description
 * Settings of the public site as the administration reads them, with the version quoted in `If-Match`.
 */
export interface AdminSiteSettings {
  // #region Properties
  /**
   * Property sections
   * @readonly
   *
   * @description
   * The six sections in the order of the page.
   *
   * @type {readonly AdminSiteSection[]}
   */
  readonly sections: readonly AdminSiteSection[];

  /**
   * Property copy
   * @readonly
   *
   * @description
   * Texts that replace those of the site, absent when not replaced.
   *
   * @type {Readonly<Partial<Record<SiteCopyKey, Readonly<BilingualText>>>>}
   */
  readonly copy: Readonly<Partial<Record<SiteCopyKey, Readonly<BilingualText>>>>;

  /**
   * Property heroTechs
   * @readonly
   *
   * @description
   * Technology keys of the hero, empty for an automatic choice.
   *
   * @type {readonly string[]}
   */
  readonly heroTechs: readonly string[];

  /**
   * Property socialImage
   * @readonly
   *
   * @description
   * Identifier of the social card image, or `null` without one.
   *
   * @type {string | null}
   */
  readonly socialImage: string | null;

  /**
   * Property cv
   * @readonly
   *
   * @description
   * Identifier of the PDF of the CV per language, `null` without one; the English site then falls back
   * on the French CV (D62).
   *
   * @type {{ readonly fr: string | null; readonly en: string | null }}
   */
  readonly cv: { readonly fr: string | null; readonly en: string | null };

  /**
   * Property availability
   * @readonly
   *
   * @description
   * Availability line and its last day (`YYYY-MM-DD`), or `null` without one.
   *
   * @type {{ readonly text: Readonly<BilingualText>; readonly until: string | null } | null}
   */
  readonly availability: {
    readonly text: Readonly<BilingualText>;
    readonly until: string | null;
  } | null;

  /**
   * Property media
   * @readonly
   *
   * @description
   * Stored media of `socialImage` and `cv`.
   *
   * @type {readonly AdminMedia[]}
   */
  readonly media: readonly AdminMedia[];

  /**
   * Property version
   * @readonly
   *
   * @description
   * Optimistic-lock version.
   *
   * @type {number}
   */
  readonly version: number;
  // #endregion
}

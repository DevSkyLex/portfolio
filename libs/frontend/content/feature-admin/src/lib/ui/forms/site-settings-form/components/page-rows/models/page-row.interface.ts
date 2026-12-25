import type { FieldTree } from '@angular/forms/signals';
import type { BilingualText } from '@vfortin/content-web-data-access/admin';
import type { SitePageKey } from '@internal/content-web-feature-admin/lib/models/site-page/site-page.interface';

/**
 * Interface PageRow
 * @interface PageRow
 *
 * @description
 * Folded row of a page in the « Référencement » tab.
 */
export interface PageRow {
  // #region Properties
  /**
   * Property key
   * @readonly
   *
   * @description
   * Page.
   *
   * @type {SitePageKey}
   */
  readonly key: SitePageKey;

  /**
   * Property id
   * @readonly
   *
   * @description
   * Stem of the ids of the row.
   *
   * @type {string}
   */
  readonly id: string;

  /**
   * Property name
   * @readonly
   *
   * @description
   * Name of the page.
   *
   * @type {string}
   */
  readonly name: string;

  /**
   * Property path
   * @readonly
   *
   * @description
   * Address after the language.
   *
   * @type {string}
   */
  readonly path: string;

  /**
   * Property address
   * @readonly
   *
   * @description
   * Address in the language of the administration, without its protocol.
   *
   * @type {string}
   */
  readonly address: string;

  /**
   * Property title
   * @readonly
   *
   * @description
   * Title in the form.
   *
   * @type {FieldTree<BilingualText, string | number, 'writable'>}
   */
  readonly title: FieldTree<BilingualText, string | number, 'writable'>;

  /**
   * Property description
   * @readonly
   *
   * @description
   * Description in the form.
   *
   * @type {FieldTree<BilingualText, string | number, 'writable'>}
   */
  readonly description: FieldTree<BilingualText, string | number, 'writable'>;

  /**
   * Property siteTitle
   * @readonly
   *
   * @description
   * Title that the site writes itself.
   *
   * @type {Readonly<BilingualText>}
   */
  readonly siteTitle: Readonly<BilingualText>;

  /**
   * Property siteDescription
   * @readonly
   *
   * @description
   * Description that the site writes itself.
   *
   * @type {Readonly<BilingualText>}
   */
  readonly siteDescription: Readonly<BilingualText>;

  /**
   * Property failed
   * @readonly
   *
   * @description
   * Whether one of its texts shows an error.
   *
   * @type {boolean}
   */
  readonly failed: boolean;
  // #endregion
}

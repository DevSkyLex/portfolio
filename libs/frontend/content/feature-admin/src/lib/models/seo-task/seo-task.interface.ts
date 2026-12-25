import type { SeoTab } from '@internal/content-web-feature-admin/lib/models/seo-tab/seo-tab.type';

/**
 * Interface SeoTask
 * @interface SeoTask
 *
 * @description
 * Row of the « À traiter » card: a problem, where it is and what opens to fix it, either the editor of
 * an article or the tab of a source.
 */
export interface SeoTask {
  // #region Properties
  /**
   * Property key
   * @readonly
   *
   * @description
   * Stable identity of the row.
   */
  readonly key: string;

  /**
   * Property severity
   * @readonly
   *
   * @description
   * How serious the problem is; the audit's informations are not tasks.
   */
  readonly severity: 'error' | 'warning';

  /**
   * Property label
   * @readonly
   *
   * @description
   * The problem in a few words (« Couverture absente »).
   */
  readonly label: string;

  /**
   * Property subject
   * @readonly
   *
   * @description
   * Title of the article or name of the source concerned.
   */
  readonly subject: string;

  /**
   * Property target
   * @readonly
   *
   * @description
   * What the row opens: the article to edit, by id, or the tab of the source.
   */
  readonly target:
    | { readonly kind: 'article'; readonly id: string }
    | { readonly kind: 'tab'; readonly tab: SeoTab };
  // #endregion
}

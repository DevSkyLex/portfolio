import type { SiteLocale } from '@vfortin/content-web-data-access/admin';
import type { DiagramSource } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-source.interface';

/**
 * Interface DiagramDialogData
 * @interface DiagramDialogData
 *
 * @description
 * Diagram opened in the dialog.
 */
export interface DiagramDialogData {
  // #region Properties
  /**
   * Property diagram
   * @readonly
   *
   * @description
   * Its language and its code.
   *
   * @type {DiagramSource}
   */
  readonly diagram: DiagramSource;

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Language of the article, which the example and the new texts take.
   *
   * @type {SiteLocale}
   */
  readonly locale: SiteLocale;

  /**
   * Property existing
   * @readonly
   *
   * @description
   * Whether the diagram already stands in the article.
   *
   * @type {boolean}
   */
  readonly existing: boolean;
  // #endregion
}

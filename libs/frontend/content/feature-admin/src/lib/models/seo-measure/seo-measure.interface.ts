import type { ChartPoint } from '@vfortin/ui';
import type { SeoFigure } from '@internal/content-web-feature-admin/lib/models/seo-figure/seo-figure.interface';
import type { SeoTab } from '@internal/content-web-feature-admin/lib/models/seo-tab/seo-tab.type';

/**
 * Type SeoMeasureId
 * @type SeoMeasureId
 *
 * @description
 * Figure of the overview that chooses the daily chart under it.
 */
export type SeoMeasureId = 'visitors' | 'views' | 'clicks' | 'position';

/**
 * Interface SeoMeasure
 * @interface SeoMeasure
 *
 * @description
 * One selectable measure of the overview: its figure and the daily chart it opens. A source without a
 * report leaves the figure without a value, its note saying why, and `unavailable` explains it in place
 * of the chart.
 */
export interface SeoMeasure {
  // #region Properties
  /**
   * Property figure
   * @readonly
   *
   * @description
   * Figure of the window, or the state of its source in words.
   */
  readonly figure: SeoFigure;

  /**
   * Property title
   * @readonly
   *
   * @description
   * Title of the daily chart (« Visiteurs par jour »).
   */
  readonly title: string;

  /**
   * Property points
   * @readonly
   *
   * @description
   * Value of each day; a day without impressions has no position and is left out.
   */
  readonly points: readonly ChartPoint[];

  /**
   * Property comparison
   * @readonly
   *
   * @description
   * Period the figure is compared with, empty without a report.
   */
  readonly comparison: string;

  /**
   * Property unavailable
   * @readonly
   *
   * @description
   * Why the source has no report, `null` when it has one.
   */
  readonly unavailable: string | null;

  /**
   * Property tab
   * @readonly
   *
   * @description
   * Tab of the source.
   */
  readonly tab: SeoTab;
  // #endregion
}

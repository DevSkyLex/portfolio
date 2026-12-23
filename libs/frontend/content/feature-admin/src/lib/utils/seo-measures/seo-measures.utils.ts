import type {
  AnalyticsData,
  SearchConsoleData,
  SeoDashboard,
} from '@vfortin/content-web-data-access/admin';
import type { ChartPoint } from '@vfortin/ui';
import { SEO_SOURCE_NAMES } from '@internal/content-web-feature-admin/lib/constants/seo-dashboard-labels.constants';
import type { SeoFigure } from '@internal/content-web-feature-admin/lib/models/seo-figure/seo-figure.interface';
import type { SeoFormatter } from '@internal/content-web-feature-admin/lib/models/seo-formatter/seo-formatter.interface';
import type {
  SeoMeasure,
  SeoMeasureId,
} from '@internal/content-web-feature-admin/lib/models/seo-measure/seo-measure.interface';
import type { SeoSectionView } from '@internal/content-web-feature-admin/lib/models/seo-section-view/seo-section-view.interface';
import type { SeoTab } from '@internal/content-web-feature-admin/lib/models/seo-tab/seo-tab.type';
import {
  analyticsFigures,
  searchConsoleFigures,
  seoComparison,
} from '@internal/content-web-feature-admin/lib/utils/seo-figures/seo-figures.utils';
import { seoSectionView } from '@internal/content-web-feature-admin/lib/utils/seo-section/seo-section.utils';

/**
 * Interface MeasureSource
 *
 * @description
 * Source of a measure: its section, its name and its tab.
 *
 * @template T - Report type.
 */
interface MeasureSource<T> {
  readonly view: SeoSectionView<T>;
  readonly name: string;
  readonly tab: SeoTab;
}

/**
 * Interface MeasureReading
 *
 * @description
 * How a measure reads a report: its label and title, the figure it takes and the daily points.
 *
 * @template T - Report type.
 */
interface MeasureReading<T> {
  readonly label: string;
  readonly title: string;
  readonly figure: string;
  readonly figures: (data: T, format: SeoFormatter) => readonly SeoFigure[];
  readonly points: (data: T) => readonly ChartPoint[];
}

/**
 * Function missingReport
 *
 * @description
 * State of a source without a report: a few words for the figure and a sentence for the chart's place.
 *
 * @param {MeasureSource<unknown>} source - Source.
 *
 * @returns {{ note: string; sentence: string }} Texts.
 */
function missingReport(source: MeasureSource<unknown>): { note: string; sentence: string } {
  switch (source.view.status) {
    case 'not-configured':
      return {
        note: $localize`:@@admin.dashboard.sources.notConfigured:Non configuré`,
        sentence: $localize`:@@admin.dashboard.overview.notConfigured:${source.name}:source: n’est pas configuré.`,
      };
    case 'error':
      return {
        note: $localize`:@@admin.dashboard.sources.failedShort:Collecte en échec`,
        sentence: $localize`:@@admin.dashboard.overview.failed:La collecte de ${source.name}:source: a échoué et aucun rapport antérieur n’est disponible.`,
      };
    // A section with a report never comes here.
    case 'ok':
    case 'pending':
      return {
        note: $localize`:@@admin.dashboard.sources.pendingShort:En attente`,
        sentence: $localize`:@@admin.dashboard.overview.pending:La première collecte de ${source.name}:source: n’a pas encore eu lieu.`,
      };
  }
}

/**
 * Function measure
 *
 * @description
 * One measure of the overview, read from its source's report or explaining why there is none.
 *
 * @template T - Report type.
 *
 * @param {MeasureSource<T>} source - Source.
 * @param {MeasureReading<T>} reading - How to read its report.
 * @param {SeoFormatter} format - Formatters.
 *
 * @returns {SeoMeasure} Measure.
 */
function measure<T extends { readonly window: AnalyticsData['window'] }>(
  source: MeasureSource<T>,
  reading: MeasureReading<T>,
  format: SeoFormatter,
): SeoMeasure {
  const data: T | null = source.view.data;
  const figure: SeoFigure | undefined =
    data === null
      ? undefined
      : reading
          .figures(data, format)
          .find((candidate: SeoFigure): boolean => candidate.id === reading.figure);
  if (data === null || !figure) {
    const missing: { note: string; sentence: string } = missingReport(source);
    return {
      figure: {
        id: reading.figure,
        label: reading.label,
        value: null,
        note: missing.note,
        delta: null,
      },
      title: reading.title,
      points: [],
      comparison: '',
      unavailable: missing.sentence,
      tab: source.tab,
    };
  }
  return {
    figure: { ...figure, label: reading.label },
    title: reading.title,
    points: reading.points(data),
    comparison: seoComparison(data.window, [figure], format),
    unavailable: null,
    tab: source.tab,
  };
}

/**
 * Function seoMeasures
 *
 * @description
 * The four measures of the overview (D51): visitors and page views of Google Analytics, clicks and
 * average position of Search Console, each compared with its own source's period before.
 *
 * @param {SeoDashboard} dashboard - Dashboard shown.
 * @param {SeoFormatter} format - Formatters of the build locale.
 *
 * @returns {Readonly<Record<SeoMeasureId, SeoMeasure>>} Measures.
 */
export function seoMeasures(
  dashboard: SeoDashboard,
  format: SeoFormatter,
): Readonly<Record<SeoMeasureId, SeoMeasure>> {
  const audience: MeasureSource<AnalyticsData> = {
    view: seoSectionView<AnalyticsData>(dashboard.analytics),
    name: SEO_SOURCE_NAMES.analytics,
    tab: 'audience',
  };
  const search: MeasureSource<SearchConsoleData> = {
    view: seoSectionView<SearchConsoleData>(dashboard.searchConsole),
    name: SEO_SOURCE_NAMES.searchConsole,
    tab: 'search-console',
  };
  const point = (date: string, value: number, display: string): ChartPoint => ({
    label: format.day(date),
    value,
    display,
  });
  return {
    visitors: measure<AnalyticsData>(
      audience,
      {
        label: $localize`:@@admin.dashboard.analytics.visitors:Visiteurs`,
        title: $localize`:@@admin.dashboard.overview.visitorsPerDay:Visiteurs par jour`,
        figure: 'users',
        figures: analyticsFigures,
        points: (data: AnalyticsData): readonly ChartPoint[] =>
          data.daily.map((day: AnalyticsData['daily'][number]): ChartPoint =>
            point(day.date, day.activeUsers, format.count(day.activeUsers)),
          ),
      },
      format,
    ),
    views: measure<AnalyticsData>(
      audience,
      {
        label: $localize`:@@admin.dashboard.analytics.pageViews:Pages vues`,
        title: $localize`:@@admin.dashboard.overview.viewsPerDay:Pages vues par jour`,
        figure: 'views',
        figures: analyticsFigures,
        points: (data: AnalyticsData): readonly ChartPoint[] =>
          data.daily.map((day: AnalyticsData['daily'][number]): ChartPoint =>
            point(day.date, day.views, format.count(day.views)),
          ),
      },
      format,
    ),
    clicks: measure<SearchConsoleData>(
      search,
      {
        label: $localize`:@@admin.dashboard.overview.clicks:Clics depuis Google`,
        title: $localize`:@@admin.dashboard.overview.clicksPerDay:Clics depuis Google par jour`,
        figure: 'clicks',
        figures: searchConsoleFigures,
        points: (data: SearchConsoleData): readonly ChartPoint[] =>
          data.daily.map((day: SearchConsoleData['daily'][number]): ChartPoint =>
            point(day.date, day.clicks, format.count(day.clicks)),
          ),
      },
      format,
    ),
    position: measure<SearchConsoleData>(
      search,
      {
        label: $localize`:@@admin.dashboard.searchConsole.position:Position moyenne`,
        title: $localize`:@@admin.dashboard.searchConsole.positionPerDay:Position moyenne par jour`,
        figure: 'position',
        figures: searchConsoleFigures,
        points: (data: SearchConsoleData): readonly ChartPoint[] =>
          data.daily
            .filter((day: SearchConsoleData['daily'][number]): boolean => day.position > 0)
            .map((day: SearchConsoleData['daily'][number]): ChartPoint =>
              point(day.date, day.position, format.decimal(day.position)),
            ),
      },
      format,
    ),
  };
}

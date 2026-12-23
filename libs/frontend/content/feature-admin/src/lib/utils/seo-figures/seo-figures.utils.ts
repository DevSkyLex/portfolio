import type {
  AnalyticsData,
  SearchConsoleData,
  SeoAudit,
  WebVitalsData,
} from '@vfortin/content-web-data-access/admin';
import type { SeoFigure } from '@internal/content-web-feature-admin/lib/models/seo-figure/seo-figure.interface';
import type { SeoFormatter } from '@internal/content-web-feature-admin/lib/models/seo-formatter/seo-formatter.interface';
import {
  positionDelta,
  relativeDelta,
} from '@internal/content-web-feature-admin/lib/utils/seo-delta/seo-delta.utils';

/**
 * Type ReportWindow
 *
 * @description
 * Window of a Google report and the period of the same length before it.
 */
type ReportWindow = AnalyticsData['window'];

/**
 * Function seoComparison
 *
 * @description
 * Sentence naming the period the figures of a report are compared with, written once per tab
 * (« Comparé au 27 oct. – 23 nov. »). The year shows only when the period starts in another one than
 * the report ends; a report whose figures carry no change has no period before, and says so.
 *
 * @param {ReportWindow} window - Window of the report.
 * @param {readonly SeoFigure[]} figures - Figures the sentence stands for.
 * @param {SeoFormatter} format - Formatters of the build locale.
 * @returns {string} Sentence.
 */
export function seoComparison(
  window: ReportWindow,
  figures: readonly SeoFigure[],
  format: SeoFormatter,
): string {
  if (figures.every((figure: SeoFigure): boolean => figure.delta === null))
    return $localize`:@@admin.dashboard.comparison.none:Aucune période précédente à comparer`;
  const { start, end } = window.previous;
  const span: string =
    start.slice(0, 4) === window.current.end.slice(0, 4)
      ? format.shortSpan(start, end)
      : format.span(start, end);
  return $localize`:@@admin.dashboard.comparison:Comparé au ${span}:span:`;
}

/**
 * Function searchConsoleFigures
 *
 * @description
 * Key figures of Search Console: clicks, impressions, CTR and the average position, lower being
 * better, each with its change against the period before.
 *
 * @param {SearchConsoleData} data - Report.
 * @param {SeoFormatter} format - Formatters.
 * @returns {SeoFigure[]} Figures.
 */
export function searchConsoleFigures(data: SearchConsoleData, format: SeoFormatter): SeoFigure[] {
  const { totals, previous } = data;
  return [
    {
      id: 'clicks',
      label: $localize`:@@admin.dashboard.searchConsole.clicks:Clics`,
      value: format.count(totals.clicks),
      note: null,
      delta: relativeDelta(totals.clicks, previous.clicks, format),
    },
    {
      id: 'impressions',
      label: $localize`:@@admin.dashboard.searchConsole.impressions:Impressions`,
      value: format.count(totals.impressions),
      note: null,
      delta: relativeDelta(totals.impressions, previous.impressions, format),
    },
    {
      id: 'ctr',
      label: $localize`:@@admin.dashboard.searchConsole.ctr:CTR`,
      value: format.percent(totals.ctr),
      note: null,
      delta: relativeDelta(totals.ctr, previous.ctr, format),
    },
    {
      id: 'position',
      label: $localize`:@@admin.dashboard.searchConsole.position:Position moyenne`,
      ...(totals.position > 0
        ? { value: format.decimal(totals.position), note: null }
        : {
            value: null,
            note: $localize`:@@admin.dashboard.kpi.noImpression:Aucune impression`,
          }),
      delta: positionDelta(totals.position, previous.position, format),
    },
  ];
}

/**
 * Function analyticsFigures
 *
 * @description
 * Key figures of the audience: visitors (GA4's active users), sessions, page views, engagement rate
 * and average engagement time, each with its change against the period before.
 *
 * @param {AnalyticsData} data - Report.
 * @param {SeoFormatter} format - Formatters.
 * @returns {SeoFigure[]} Figures.
 */
export function analyticsFigures(data: AnalyticsData, format: SeoFormatter): SeoFigure[] {
  const { totals, previous } = data;
  return [
    {
      id: 'users',
      label: $localize`:@@admin.dashboard.analytics.visitors:Visiteurs`,
      value: format.count(totals.activeUsers),
      note: null,
      delta: relativeDelta(totals.activeUsers, previous.activeUsers, format),
    },
    {
      id: 'sessions',
      label: $localize`:@@admin.dashboard.analytics.sessions:Sessions`,
      value: format.count(totals.sessions),
      note: null,
      delta: relativeDelta(totals.sessions, previous.sessions, format),
    },
    {
      id: 'views',
      label: $localize`:@@admin.dashboard.analytics.pageViews:Pages vues`,
      value: format.count(totals.views),
      note: null,
      delta: relativeDelta(totals.views, previous.views, format),
    },
    {
      id: 'engagement',
      label: $localize`:@@admin.dashboard.analytics.engagementRate:Taux d’engagement`,
      value: format.percent(totals.engagementRate),
      note: null,
      delta: relativeDelta(totals.engagementRate, previous.engagementRate, format),
    },
    {
      id: 'duration',
      label: $localize`:@@admin.dashboard.analytics.averageEngagement:Durée d’engagement moyenne`,
      value: format.duration(totals.averageEngagementSeconds),
      note: null,
      delta: relativeDelta(
        totals.averageEngagementSeconds,
        previous.averageEngagementSeconds,
        format,
      ),
    },
  ];
}

/**
 * Function webVitalsFigures
 *
 * @description
 * Key figures of the Web Vitals: the measures, those PageSpeed could not take and the median lab
 * score of each strategy, in words without any; no period to compare.
 *
 * @param {WebVitalsData} data - Report.
 * @param {SeoFormatter} format - Formatters.
 * @returns {SeoFigure[]} Figures.
 */
export function webVitalsFigures(data: WebVitalsData, format: SeoFormatter): SeoFigure[] {
  const median = (strategy: 'mobile' | 'desktop'): Pick<SeoFigure, 'value' | 'note'> => {
    const scores: number[] = data.rows
      .filter((row: WebVitalsData['rows'][number]): boolean => row.strategy === strategy)
      .map(
        (row: WebVitalsData['rows'][number]): number | null =>
          row.measure?.lab.performanceScore ?? null,
      )
      .filter((score: number | null): score is number => score !== null)
      .sort((a: number, b: number): number => a - b);
    if (scores.length === 0)
      return {
        value: null,
        note: $localize`:@@admin.dashboard.vitals.figures.noScore:Aucun score`,
      };
    const middle: number = Math.floor(scores.length / 2);
    const value: number =
      scores.length % 2
        ? (scores[middle] ?? 0)
        : ((scores[middle - 1] ?? 0) + (scores[middle] ?? 0)) / 2;
    return { value: format.count(value), note: null };
  };
  return [
    {
      id: 'measures',
      label: $localize`:@@admin.dashboard.vitals.figures.measures:Mesures`,
      value: format.count(data.rows.length),
      note: null,
      delta: null,
    },
    {
      id: 'failed',
      label: $localize`:@@admin.dashboard.vitals.figures.failed:Mesures impossibles`,
      value: format.count(
        data.rows.filter((row: WebVitalsData['rows'][number]): boolean => row.error !== null)
          .length,
      ),
      note: null,
      delta: null,
    },
    {
      id: 'mobile',
      label: $localize`:@@admin.dashboard.vitals.figures.mobile:Score labo médian, mobile`,
      ...median('mobile'),
      delta: null,
    },
    {
      id: 'desktop',
      label: $localize`:@@admin.dashboard.vitals.figures.desktop:Score labo médian, ordinateur`,
      ...median('desktop'),
      delta: null,
    },
  ];
}

/**
 * Function auditFigures
 *
 * @description
 * Key figures of the audit: findings per severity, published projects and drafts, and the next
 * sitemap's URLs; no period to compare.
 *
 * @param {SeoAudit} audit - Audit.
 * @param {SeoFormatter} format - Formatters.
 * @returns {SeoFigure[]} Figures.
 */
export function auditFigures(audit: SeoAudit, format: SeoFormatter): SeoFigure[] {
  const { totals, sitemap } = audit;
  return [
    {
      id: 'error',
      label: $localize`:@@admin.dashboard.audit.totals.errors:Erreurs`,
      value: format.count(totals.issues.error),
      note: null,
      delta: null,
    },
    {
      id: 'warning',
      label: $localize`:@@admin.dashboard.audit.totals.warnings:Avertissements`,
      value: format.count(totals.issues.warning),
      note: null,
      delta: null,
    },
    {
      id: 'info',
      label: $localize`:@@admin.dashboard.audit.totals.infos:Infos`,
      value: format.count(totals.issues.info),
      note: null,
      delta: null,
    },
    {
      id: 'published',
      label: $localize`:@@admin.dashboard.audit.totals.published:Articles publiés`,
      value: format.count(totals.published),
      note: null,
      delta: null,
    },
    {
      id: 'drafts',
      label: $localize`:@@admin.dashboard.audit.totals.drafts:Brouillons`,
      value: format.count(totals.drafts),
      note: null,
      delta: null,
    },
    {
      id: 'sitemap',
      label: $localize`:@@admin.dashboard.audit.totals.sitemap:URL du sitemap`,
      value: format.count(sitemap.urls),
      note: null,
      delta: null,
    },
  ];
}

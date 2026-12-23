import type { SeoAudit, SeoDashboard } from '@vfortin/content-web-data-access/admin';
import {
  SEO_AUDIT_CODE_LABELS,
  SEO_SOURCE_NAMES,
} from '@internal/content-web-feature-admin/lib/constants/seo-dashboard-labels.constants';
import type { SeoSectionView } from '@internal/content-web-feature-admin/lib/models/seo-section-view/seo-section-view.interface';
import type { SeoTab } from '@internal/content-web-feature-admin/lib/models/seo-tab/seo-tab.type';
import type { SeoTask } from '@internal/content-web-feature-admin/lib/models/seo-task/seo-task.interface';
import { seoSectionView } from '@internal/content-web-feature-admin/lib/utils/seo-section/seo-section.utils';

/**
 * Function sourceTasks
 *
 * @description
 * Task of a Google source, if any: a collection that failed (an error without any report left, a
 * warning beside the last good one) or a source still to configure. A first collection to come needs
 * nothing from the owner.
 *
 * @param {string} name - Product name.
 * @param {SeoTab} tab - Tab of the source.
 * @param {SeoSectionView<unknown>} view - Section of the dashboard.
 *
 * @returns {SeoTask[]} No task or one.
 */
function sourceTasks(name: string, tab: SeoTab, view: SeoSectionView<unknown>): SeoTask[] {
  if (view.status !== 'error' && view.status !== 'not-configured') return [];
  return [
    {
      key: tab,
      severity: view.status === 'error' && view.data === null ? 'error' : 'warning',
      label:
        view.status === 'error'
          ? $localize`:@@admin.dashboard.sources.failedShort:Collecte en échec`
          : $localize`:@@admin.dashboard.sources.toConfigure:Source à configurer`,
      subject: name,
      target: { kind: 'tab', tab },
    },
  ];
}

/**
 * Function auditTasks
 *
 * @description
 * Tasks of the audit: one per article and kind of problem, so that a text missing in both languages
 * is one row, at its worst severity. Informations stay in the audit tab.
 *
 * @param {SeoAudit} audit - Audit of the published articles.
 *
 * @returns {SeoTask[]} Tasks, in the audit's order.
 */
function auditTasks(audit: SeoAudit): SeoTask[] {
  return audit.projects.flatMap((article: SeoAudit['projects'][number]): SeoTask[] => {
    const tasks: Map<string, SeoTask> = new Map();
    for (const issue of article.issues) {
      if (issue.severity === 'info') continue;
      if (issue.severity === 'warning' && tasks.has(issue.code)) continue;
      tasks.set(issue.code, {
        key: `${article.id}:${issue.code}`,
        severity: issue.severity,
        label: SEO_AUDIT_CODE_LABELS[issue.code],
        subject: article.title,
        target: { kind: 'article', id: article.id },
      });
    }
    return [...tasks.values()];
  });
}

/**
 * Function seoTasks
 *
 * @description
 * What the owner can fix, the errors first, a source before the articles at equal severity.
 *
 * @param {SeoDashboard} dashboard - Dashboard shown.
 *
 * @returns {readonly SeoTask[]} Tasks.
 */
export function seoTasks(dashboard: SeoDashboard): readonly SeoTask[] {
  const tasks: SeoTask[] = [
    ...sourceTasks(
      SEO_SOURCE_NAMES.searchConsole,
      'search-console',
      seoSectionView<unknown>(dashboard.searchConsole),
    ),
    ...sourceTasks(
      SEO_SOURCE_NAMES.analytics,
      'audience',
      seoSectionView<unknown>(dashboard.analytics),
    ),
    ...sourceTasks(
      SEO_SOURCE_NAMES.webVitals,
      'vitals',
      seoSectionView<unknown>(dashboard.webVitals),
    ),
    ...auditTasks(dashboard.audit),
  ];
  return [
    ...tasks.filter((task: SeoTask): boolean => task.severity === 'error'),
    ...tasks.filter((task: SeoTask): boolean => task.severity === 'warning'),
  ];
}

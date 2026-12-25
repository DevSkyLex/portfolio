import type { SeoAudit, SeoDashboard } from '@vfortin/content-web-data-access/admin';
import type { SeoTask } from '@internal/content-web-feature-admin/lib/models/seo-task/seo-task.interface';
import { seoTasks } from '@internal/content-web-feature-admin/lib/utils/seo-tasks/seo-tasks.utils';

/**
 * Function dashboard
 *
 * @description
 * Dashboard without any problem, with the given sections or articles.
 *
 * @param {object} changes - Sections replaced.
 *
 * @returns {SeoDashboard} Dashboard.
 */
const dashboard = (changes: object = {}): SeoDashboard =>
  ({
    searchConsole: { status: 'ok', fetchedAt: '2026-12-22T08:00:00.000Z', data: {} },
    analytics: { status: 'ok', fetchedAt: '2026-12-22T08:00:00.000Z', data: {} },
    webVitals: { status: 'pending', fetchedAt: null },
    audit: { projects: [] },
    ...changes,
  }) as unknown as SeoDashboard;

/**
 * Function article
 *
 * @description
 * Audited article with its findings.
 *
 * @param {string} id - Identifier.
 * @param {string} title - Title.
 * @param {SeoAudit['projects'][number]['issues']} issues - Findings.
 *
 * @returns {object} Article.
 */
const article = (
  id: string,
  title: string,
  issues: SeoAudit['projects'][number]['issues'],
): object => ({ id, title, issues });

/**
 * Function failure
 *
 * @description
 * Section whose last collection failed.
 *
 * @param {object | null} data - Report kept from before, if any.
 *
 * @returns {object} Section.
 */
const failure = (data: object | null): object => ({
  status: 'error',
  fetchedAt: data ? '2026-12-21T08:00:00.000Z' : null,
  attemptedAt: '2026-12-22T08:00:00.000Z',
  error: { code: 'permission-denied', message: 'Denied.' },
  data,
});

describe('seoTasks', (): void => {
  it('has nothing to do when the sources answer and the audit finds nothing, a first collection to come included', (): void => {
    expect(seoTasks(dashboard())).toEqual([]);
  });

  it('lists the errors before the warnings, a source before the articles', (): void => {
    const tasks: readonly SeoTask[] = seoTasks(
      dashboard({
        searchConsole: failure({}),
        analytics: failure(null),
        webVitals: { status: 'not-configured', fetchedAt: null, missing: ['SEO_PSI_KEY'] },
        audit: {
          projects: [
            article('a', 'Movah', [{ code: 'cover-missing', severity: 'warning', locale: null }]),
            article('b', 'Fireguard', [
              { code: 'cover-alt-missing', severity: 'error', locale: 'fr' },
            ]),
          ],
        },
      }),
    );
    expect(
      tasks.map((task: SeoTask): readonly string[] => [task.severity, task.label, task.subject]),
    ).toEqual([
      ['error', 'Collecte en échec', 'Google Analytics'],
      ['error', 'Couverture sans texte alternatif', 'Fireguard'],
      ['warning', 'Collecte en échec', 'Search Console'],
      ['warning', 'Source à configurer', 'PageSpeed Insights'],
      ['warning', 'Couverture absente', 'Movah'],
    ]);
    expect(tasks.map((task: SeoTask): SeoTask['target'] => task.target)).toEqual([
      { kind: 'tab', tab: 'audience' },
      { kind: 'article', id: 'b' },
      { kind: 'tab', tab: 'search-console' },
      { kind: 'tab', tab: 'vitals' },
      { kind: 'article', id: 'a' },
    ]);
  });

  it('groups a problem found in both languages of an article at its worst severity and leaves the informations out', (): void => {
    const tasks: readonly SeoTask[] = seoTasks(
      dashboard({
        audit: {
          projects: [
            article('a', 'Movah', [
              { code: 'cover-alt-missing', severity: 'warning', locale: 'fr' },
              { code: 'cover-alt-missing', severity: 'error', locale: 'en' },
              { code: 'cover-alt-missing', severity: 'warning', locale: 'en' },
              { code: 'translation-missing', severity: 'info', locale: 'en' },
            ]),
          ],
        },
      }),
    );
    expect(tasks).toEqual([
      {
        key: 'a:cover-alt-missing',
        severity: 'error',
        label: 'Couverture sans texte alternatif',
        subject: 'Movah',
        target: { kind: 'article', id: 'a' },
      },
    ]);
  });
});

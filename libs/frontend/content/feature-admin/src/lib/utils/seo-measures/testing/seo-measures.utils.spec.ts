import type { SeoDashboard } from '@vfortin/content-web-data-access/admin';
import type { SeoFormatter } from '@internal/content-web-feature-admin/lib/models/seo-formatter/seo-formatter.interface';
import type {
  SeoMeasure,
  SeoMeasureId,
} from '@internal/content-web-feature-admin/lib/models/seo-measure/seo-measure.interface';
import { seoFormatter } from '@internal/content-web-feature-admin/lib/utils/seo-format/seo-format.utils';
import { seoMeasures } from '@internal/content-web-feature-admin/lib/utils/seo-measures/seo-measures.utils';

/**
 * Constant SEARCH
 *
 * @description
 * Search Console report whose last day had no impression.
 */
const SEARCH: object = {
  window: {
    range: '7d',
    current: { start: '2026-12-15', end: '2026-12-21' },
    previous: { start: '2026-12-08', end: '2026-12-14' },
  },
  totals: { clicks: 12, impressions: 90, ctr: 0.13, position: 6 },
  previous: { clicks: 10, impressions: 80, ctr: 0.12, position: 8 },
  daily: [
    { date: '2026-12-20', clicks: 3, impressions: 9, ctr: 0.3, position: 5.5 },
    { date: '2026-12-21', clicks: 0, impressions: 0, ctr: 0, position: 0 },
  ],
};

/**
 * Function measures
 *
 * @description
 * Measures of a dashboard with a Search Console report and the given GA4 section.
 *
 * @param {object} analytics - GA4 section.
 *
 * @returns {Readonly<Record<SeoMeasureId, SeoMeasure>>} Measures.
 */
const measures = (analytics: object): Readonly<Record<SeoMeasureId, SeoMeasure>> => {
  const format: SeoFormatter = seoFormatter('fr');
  return seoMeasures(
    {
      searchConsole: { status: 'ok', fetchedAt: '2026-12-22T08:00:00.000Z', data: SEARCH },
      analytics,
    } as unknown as SeoDashboard,
    format,
  );
};

describe('seoMeasures', (): void => {
  it('reads the clicks and the position of Search Console, days without impressions left out of the position', (): void => {
    const { clicks, position } = measures({ status: 'pending', fetchedAt: null });
    expect(clicks.figure.label).toBe('Clics depuis Google');
    expect(clicks.figure.value).toBe('12');
    expect(clicks.points.map((point) => point.value)).toEqual([3, 0]);
    expect(clicks.comparison.replace(/[\u2009\u202f\u00a0]/g, ' ')).toBe('Comparé au 8–14 déc.');
    expect(clicks.unavailable).toBeNull();
    expect(position.figure.delta?.display).toBe('2 places gagnées');
    expect(position.points).toEqual([{ label: '20 déc.', value: 5.5, display: '5,5' }]);
    expect(position.tab).toBe('search-console');
  });

  it.each([
    [
      { status: 'not-configured', fetchedAt: null, missing: [] },
      'Non configuré',
      'Google Analytics n’est pas configuré.',
    ],
    [
      { status: 'pending', fetchedAt: null },
      'En attente',
      'La première collecte de Google Analytics n’a pas encore eu lieu.',
    ],
    [
      {
        status: 'error',
        fetchedAt: null,
        attemptedAt: '2026-12-22T08:00:00.000Z',
        error: { code: 'quota', message: 'Quota.' },
        data: null,
      },
      'Collecte en échec',
      'La collecte de Google Analytics a échoué et aucun rapport antérieur n’est disponible.',
    ],
  ])(
    'says why a source has no figure (%o)',
    (section: object, note: string, sentence: string): void => {
      const { visitors, views }: Readonly<Record<SeoMeasureId, SeoMeasure>> = measures(section);
      for (const measure of [visitors, views]) {
        expect(measure.figure.value).toBeNull();
        expect(measure.figure.note).toBe(note);
        expect(measure.unavailable).toBe(sentence);
        expect(measure.points).toEqual([]);
        expect(measure.comparison).toBe('');
        expect(measure.tab).toBe('audience');
      }
    },
  );
});

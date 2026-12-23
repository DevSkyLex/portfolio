import type { SearchConsoleData, WebVitalsData } from '@vfortin/content-web-data-access/admin';
import type { SeoFigure } from '@internal/content-web-feature-admin/lib/models/seo-figure/seo-figure.interface';
import type { SeoFormatter } from '@internal/content-web-feature-admin/lib/models/seo-formatter/seo-formatter.interface';
import {
  searchConsoleFigures,
  seoComparison,
  webVitalsFigures,
} from '@internal/content-web-feature-admin/lib/utils/seo-figures/seo-figures.utils';
import { seoFormatter } from '@internal/content-web-feature-admin/lib/utils/seo-format/seo-format.utils';

/**
 * Constant WINDOW
 *
 * @description
 * Window of 28 days.
 */
const WINDOW: SearchConsoleData['window'] = {
  range: '28d',
  current: { start: '2026-11-24', end: '2026-12-21' },
  previous: { start: '2026-10-27', end: '2026-11-23' },
};

/**
 * Function figures
 *
 * @description
 * Search Console figures of two periods.
 *
 * @param {number} position - Average position of the window, 0 without impressions.
 * @param {number} previousClicks - Clicks of the period before.
 *
 * @returns {readonly SeoFigure[]} Figures.
 */
const figures = (position: number, previousClicks: number): readonly SeoFigure[] =>
  searchConsoleFigures(
    {
      window: WINDOW,
      totals: { clicks: 10, impressions: 0, ctr: 0, position },
      previous: { clicks: previousClicks, impressions: 0, ctr: 0, position: 0 },
    } as unknown as SearchConsoleData,
    seoFormatter('fr'),
  );

describe('seoComparison', (): void => {
  const format: SeoFormatter = seoFormatter('fr');
  const plain = (text: string): string => text.replace(/[\u2009\u202f\u00a0]/g, ' ');

  it('names the period compared, its year only when it is another one', (): void => {
    expect(plain(seoComparison(WINDOW, figures(8, 5), format))).toBe(
      'Comparé au 27 oct. – 23 nov.',
    );
    expect(
      plain(
        seoComparison(
          { ...WINDOW, previous: { start: '2025-12-02', end: '2025-12-29' } },
          figures(8, 5),
          format,
        ),
      ),
    ).toBe('Comparé au 2–29 déc. 2025');
  });

  it('says when no figure has a period before', (): void => {
    expect(seoComparison(WINDOW, figures(8, 0), format)).toBe(
      'Aucune période précédente à comparer',
    );
  });
});

describe('searchConsoleFigures', (): void => {
  it('replaces a position without impressions by words', (): void => {
    expect(figures(0, 5)[3]).toEqual({
      id: 'position',
      label: 'Position moyenne',
      value: null,
      note: 'Aucune impression',
      delta: null,
    });
  });
});

describe('webVitalsFigures', (): void => {
  it('replaces a median without any score by words', (): void => {
    const none: readonly SeoFigure[] = webVitalsFigures(
      { rows: [] } as unknown as WebVitalsData,
      seoFormatter('fr'),
    );
    expect(none.map((figure: SeoFigure) => [figure.value, figure.note])).toEqual([
      ['0', null],
      ['0', null],
      [null, 'Aucun score'],
      [null, 'Aucun score'],
    ]);
  });
});

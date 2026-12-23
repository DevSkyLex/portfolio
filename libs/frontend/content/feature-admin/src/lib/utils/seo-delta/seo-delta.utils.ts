import type { SeoDelta } from '@internal/content-web-feature-admin/lib/models/seo-delta/seo-delta.interface';
import type { SeoFormatter } from '@internal/content-web-feature-admin/lib/models/seo-formatter/seo-formatter.interface';

/**
 * Function relativeDelta
 *
 * @description
 * Relative change of a figure where more is better (clicks, users) or worse, as a signed
 * percentage. Without a previous value there is nothing to compare: `null`. A change under 0.05 %
 * is flat.
 *
 * @param {number} current - Figure of the window.
 * @param {number} previous - Figure of the period before.
 * @param {SeoFormatter} format - Locale formatters.
 * @param {'higher' | 'lower'} better - Which way is good for the site.
 *
 * @returns {SeoDelta | null} Change, or `null` when the period before is zero.
 */
export function relativeDelta(
  current: number,
  previous: number,
  format: SeoFormatter,
  better: 'higher' | 'lower' = 'higher',
): SeoDelta | null {
  if (previous <= 0) return null;
  const change: number = (current - previous) / previous;
  return {
    display: format.signedPercent(change),
    tone:
      Math.abs(change) < 0.0005 ? 'flat' : change > 0 === (better === 'higher') ? 'good' : 'bad',
  };
}

/**
 * Function positionDelta
 *
 * @description
 * Change of the average search position in words, since a lower number is better and its sign alone
 * would mislead: places gained (« 1,3 place gagnée ») or lost. A position of 0 means no impression, so
 * either period at 0 gives `null`; a change under 0.05 is unchanged. `$localize` has no plural forms:
 * the French singular covers everything below 2.
 *
 * @param {number} current - Average position of the window.
 * @param {number} previous - Average position of the period before.
 * @param {SeoFormatter} format - Locale formatters.
 *
 * @returns {SeoDelta | null} Change, or `null` without impressions in either period.
 */
export function positionDelta(
  current: number,
  previous: number,
  format: SeoFormatter,
): SeoDelta | null {
  if (current <= 0 || previous <= 0) return null;
  const gained: number = previous - current;
  // Rounded as displayed, so that « 2,0 » takes the plural and « 0,0 » reads as unchanged.
  const amount: number = Math.round(Math.abs(gained) * 10) / 10;
  if (amount === 0)
    return {
      display: $localize`:@@admin.dashboard.kpi.placesUnchanged:inchangée`,
      tone: 'flat',
    };
  const places: string = format.amount(amount);
  if (gained > 0)
    return {
      display: format.singular(amount)
        ? $localize`:@@admin.dashboard.kpi.placesGained.one:${places}:places: place gagnée`
        : $localize`:@@admin.dashboard.kpi.placesGained.other:${places}:places: places gagnées`,
      tone: 'good',
    };
  return {
    display: format.singular(amount)
      ? $localize`:@@admin.dashboard.kpi.placesLost.one:${places}:places: place perdue`
      : $localize`:@@admin.dashboard.kpi.placesLost.other:${places}:places: places perdues`,
    tone: 'bad',
  };
}

import { relativeDate } from '@internal/contact-web-feature-admin/lib/utils/relative-date/relative-date.utils';

// Local instants: the label follows the time zone of the browser.
const NOW: number = new Date(2026, 10, 2, 12, 0).getTime();
const at: (...parts: [number, number, number, number, number]) => string = (...parts): string =>
  new Date(...parts).toISOString();
// Intl sets no-break spaces (U+00A0, U+202F) around some units.
const label: (iso: string, locale?: string) => string = (iso: string, locale = 'fr'): string =>
  relativeDate(iso, locale, NOW).replace(/[\u00a0\u202f]/g, ' ');

describe('relativeDate', () => {
  it('names today and yesterday by the calendar, not by the hours gone', () => {
    expect(label(at(2026, 10, 2, 11, 59))).toBe('aujourd’hui à 11:59');
    expect(label(at(2026, 10, 2, 0, 0))).toBe('aujourd’hui à 00:00');
    expect(label(at(2026, 10, 1, 23, 59))).toBe('hier à 23:59');
    expect(label(at(2026, 10, 1, 0, 5))).toBe('hier à 00:05');
  });

  it('writes the day out before yesterday, with the year only when it differs', () => {
    expect(label(at(2026, 9, 31, 23, 59))).toBe('31 oct. à 23:59');
    expect(label(at(2026, 0, 12, 9, 5))).toBe('12 janv. à 09:05');
    expect(label(at(2025, 11, 31, 9, 5))).toBe('31 déc. 2025 à 09:05');
  });

  it('counts whole days across a clock change', () => {
    // The clocks of Europe go back on 25 October 2026: that day has 25 hours.
    const now: number = new Date(2026, 9, 26, 0, 30).getTime();
    expect(relativeDate(at(2026, 9, 25, 0, 30), 'fr', now)).toBe('hier à 00:30');
  });

  it('writes a date to come out, as a clock ahead of the reader gives', () => {
    expect(label(at(2026, 10, 3, 9, 0))).toBe('3 nov. à 09:00');
  });

  it('spells the day and the time in the given locale', () => {
    expect(label(at(2026, 10, 2, 9, 5), 'en')).toBe('today à 9:05 AM');
    expect(label(at(2026, 10, 1, 17, 51), 'en')).toBe('yesterday à 5:51 PM');
    expect(label(at(2026, 9, 12, 9, 5), 'en')).toBe('Oct 12 à 9:05 AM');
    expect(label(at(2025, 9, 12, 9, 5), 'en')).toBe('Oct 12, 2025 à 9:05 AM');
  });
});

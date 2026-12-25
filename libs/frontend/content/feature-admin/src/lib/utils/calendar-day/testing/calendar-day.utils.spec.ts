import {
  dateToDay,
  dayToDate,
  siteToday,
} from '@internal/content-web-feature-admin/lib/utils/calendar-day/calendar-day.utils';

describe('dayToDate', (): void => {
  it('reads the day where the owner is, without a shift of time zone', (): void => {
    const date: Date | null = dayToDate('2026-09-01');
    expect([date?.getFullYear(), date?.getMonth(), date?.getDate()]).toEqual([2026, 8, 1]);
  });

  it('refuses what is not a day of the calendar', (): void => {
    for (const day of ['', '2026-02-30', '2026-9-1', '2026-09-01T00:00:00Z'])
      expect(dayToDate(day)).toBeNull();
  });
});

describe('dateToDay', (): void => {
  it('writes back the day that was read', (): void => {
    for (const day of ['2026-01-01', '2026-03-29', '2026-10-25', '2026-12-31'])
      expect(dateToDay(dayToDate(day))).toBe(day);
    expect(dateToDay(null)).toBe('');
  });
});

describe('siteToday', (): void => {
  it('changes day at midnight in Paris, in winter and in summer', (): void => {
    expect(siteToday(new Date('2026-12-24T22:59:59Z'))).toBe('2026-12-24');
    expect(siteToday(new Date('2026-12-24T23:00:00Z'))).toBe('2026-12-25');
    expect(siteToday(new Date('2026-07-31T21:59:59Z'))).toBe('2026-07-31');
    expect(siteToday(new Date('2026-07-31T22:00:00Z'))).toBe('2026-08-01');
  });
});

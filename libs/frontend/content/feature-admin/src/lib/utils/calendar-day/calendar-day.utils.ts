/**
 * Function dayToDate
 *
 * @description
 * Local date of a calendar day, for the date picker: read part by part, because `new Date('2026-09-01')`
 * is midnight in UTC, which is the day before in America.
 *
 * @param {string} day - Day as `YYYY-MM-DD`, or an empty string.
 *
 * @returns {Date | null} The date, or `null` without a valid day.
 */
export function dayToDate(day: string): Date | null {
  const parts: RegExpExecArray | null = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!parts) return null;
  const date: Date = new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
  return dateToDay(date) === day ? date : null;
}

/**
 * Function dateToDay
 *
 * @description
 * Calendar day of a local date, the reverse of `dayToDate`.
 *
 * @param {Date | null} date - Date chosen in the picker.
 *
 * @returns {string} Day as `YYYY-MM-DD`, or an empty string.
 */
export function dateToDay(date: Date | null): string {
  if (!date) return '';
  const part = (value: number, length: number): string => String(value).padStart(length, '0');
  return `${part(date.getFullYear(), 4)}-${part(date.getMonth() + 1, 2)}-${part(date.getDate(), 2)}`;
}

/**
 * Function siteToday
 *
 * @description
 * Today in Paris, the day the site compares the last day of the availability with.
 *
 * @param {Date} [now] - Instant read, the present one by default.
 *
 * @returns {string} Day as `YYYY-MM-DD`.
 */
export function siteToday(now: Date = new Date()): string {
  const parts: Map<string, string> = new Map<string, string>(
    new Intl.DateTimeFormat('en', {
      timeZone: 'Europe/Paris',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .formatToParts(now)
      .map((part: Intl.DateTimeFormatPart): [string, string] => [part.type, part.value]),
  );
  return ['year', 'month', 'day'].map((type: string): string => parts.get(type) ?? '').join('-');
}

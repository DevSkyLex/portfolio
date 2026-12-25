/**
 * Constant DAY_MS
 *
 * @description
 * One day, in milliseconds.
 *
 * @type {number}
 */
const DAY_MS: number = 24 * 60 * 60 * 1000;

/**
 * Function dayOffset
 *
 * @description
 * Calendar days between two instants in the time zone of the browser, whatever their hours. The division is
 * rounded because a day of a clock change has 23 or 25 hours.
 *
 * @param {Date} date - Instant to place.
 * @param {Date} today - Reference instant.
 *
 * @returns {number} 0 for the same day, -1 for the day before.
 */
function dayOffset(date: Date, today: Date): number {
  const midnight = (instant: Date): number =>
    new Date(instant.getFullYear(), instant.getMonth(), instant.getDate()).getTime();
  return Math.round((midnight(date) - midnight(today)) / DAY_MS);
}

/**
 * Function relativeDate
 *
 * @description
 * Date of a message or of a reply, written the same way in the list, in the pane and in the conversation: the
 * day ("aujourd’hui", "hier", then the day and month, with the year when it is not the current one) and the
 * time.
 *
 * @param {string} iso - ISO 8601 instant.
 * @param {string} locale - Locale that spells the label, the build's `LOCALE_ID`.
 * @param {number} now - Reference instant in milliseconds; the current time by default.
 *
 * @returns {string} The label in that locale ("hier à 17:51", "yesterday at 5:51 PM").
 */
export function relativeDate(iso: string, locale: string, now: number = Date.now()): string {
  const date: Date = new Date(iso);
  const today: Date = new Date(now);
  const offset: number = dayOffset(date, today);
  const recent: boolean = offset === 0 || offset === -1;
  const sameYear: boolean = date.getFullYear() === today.getFullYear();
  const day: string = recent
    ? new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(offset, 'day')
    : new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'short',
        ...(sameYear ? {} : { year: 'numeric' }),
      }).format(date);
  const time: string = new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(date);
  return $localize`:@@admin.inbox.date.at:${day}:day: à ${time}:time:`;
}

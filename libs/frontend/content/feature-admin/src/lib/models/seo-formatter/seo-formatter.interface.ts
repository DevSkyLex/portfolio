/**
 * Interface SeoFormatter
 * @interface SeoFormatter
 *
 * @description
 * Formatters of the « Tableau de bord » figures in one build locale (`LOCALE_ID`), each built once
 * on `Intl`. Days (`YYYY-MM-DD`) are calendar days, formatted in UTC so that no time zone shifts them;
 * instants follow the viewer's time zone.
 */
export interface SeoFormatter {
  // #region Properties
  /**
   * Property count
   * @readonly
   *
   * @description
   * Whole number with grouping (`12 345`).
   */
  readonly count: (value: number) => string;

  /**
   * Property compact
   * @readonly
   *
   * @description
   * Compact number for axis ticks (`1,2 k`).
   */
  readonly compact: (value: number) => string;

  /**
   * Property percent
   * @readonly
   *
   * @description
   * Ratio from 0 to 1 as a percentage with at most one decimal (`4,2 %`).
   */
  readonly percent: (ratio: number) => string;

  /**
   * Property signedPercent
   * @readonly
   *
   * @description
   * Signed change ratio as a percentage (`+12 %`, `−3,5 %`).
   */
  readonly signedPercent: (ratio: number) => string;

  /**
   * Property decimal
   * @readonly
   *
   * @description
   * Number with one decimal (`8,3`), for average positions and the places they gain or lose.
   */
  readonly decimal: (value: number) => string;

  /**
   * Property amount
   * @readonly
   *
   * @description
   * Number with at most one decimal, none when it is whole (`1,3`, `2`).
   */
  readonly amount: (value: number) => string;

  /**
   * Property singular
   * @readonly
   *
   * @description
   * Whether the build locale writes the noun of a number in the singular (`1,3 place` in French,
   * `1.3 places` in English).
   */
  readonly singular: (value: number) => boolean;

  /**
   * Property duration
   * @readonly
   *
   * @description
   * Seconds as minutes and seconds (`1 min 23 s`, `42 s`).
   */
  readonly duration: (seconds: number) => string;

  /**
   * Property seconds
   * @readonly
   *
   * @description
   * Milliseconds as seconds with one decimal (`2,4 s`), for LCP.
   */
  readonly seconds: (milliseconds: number) => string;

  /**
   * Property milliseconds
   * @readonly
   *
   * @description
   * Whole milliseconds (`180 ms`), for INP and TBT.
   */
  readonly milliseconds: (milliseconds: number) => string;

  /**
   * Property shift
   * @readonly
   *
   * @description
   * Unitless layout shift with two decimals (`0,05`), for CLS.
   */
  readonly shift: (value: number) => string;

  /**
   * Property day
   * @readonly
   *
   * @description
   * Calendar day, short (`4 nov.`).
   */
  readonly day: (isoDay: string) => string;

  /**
   * Property span
   * @readonly
   *
   * @description
   * Range of calendar days (`8 oct. – 4 nov. 2026`).
   */
  readonly span: (start: string, end: string) => string;

  /**
   * Property shortSpan
   * @readonly
   *
   * @description
   * Range of calendar days without its year (`27 oct. – 23 nov.`), for a range of the current year.
   */
  readonly shortSpan: (start: string, end: string) => string;

  /**
   * Property dateTime
   * @readonly
   *
   * @description
   * Instant with its date and time (`4 nov. 2026, 10:32`).
   */
  readonly dateTime: (iso: string) => string;

  /**
   * Property instantDay
   * @readonly
   *
   * @description
   * Day of an instant, short (`22 déc.`).
   */
  readonly instantDay: (iso: string) => string;

  /**
   * Property time
   * @readonly
   *
   * @description
   * Time of an instant (`10:32`).
   */
  readonly time: (iso: string) => string;
  // #endregion
}

/**
 * Interface SeoDelta
 * @interface SeoDelta
 *
 * @description
 * Change of a figure against the period before: its display and whether it is good for the site (more
 * clicks, a lower average position).
 */
export interface SeoDelta {
  // #region Properties
  /**
   * Property display
   * @readonly
   *
   * @description
   * Signed change (`+12 %`), or the places gained or lost by a search position
   * (`1,3 place gagnée`).
   *
   * @type {string}
   */
  readonly display: string;

  /**
   * Property tone
   * @readonly
   *
   * @description
   * `good` or `bad` for the site, `flat` without a change worth a colour.
   *
   * @type {'good' | 'bad' | 'flat'}
   */
  readonly tone: 'good' | 'bad' | 'flat';
  // #endregion
}

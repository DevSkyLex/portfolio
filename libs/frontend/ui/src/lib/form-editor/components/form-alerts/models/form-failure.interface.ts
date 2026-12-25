/**
 * Interface FormFailure
 * @interface FormFailure
 *
 * @description
 * Part of a read error that the alert above a form shows: the error of a store fits it.
 */
export interface FormFailure {
  // #region Properties
  /**
   * Property message
   * @readonly
   *
   * @description
   * Localized text of the error.
   *
   * @type {string}
   */
  readonly message: string;

  /**
   * Property status
   * @readonly
   *
   * @description
   * HTTP status, `null` when no answer came.
   *
   * @type {number | null}
   */
  readonly status: number | null;
  // #endregion
}

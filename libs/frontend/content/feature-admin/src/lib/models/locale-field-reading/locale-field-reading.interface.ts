/**
 * Interface LocaleFieldReading
 * @interface LocaleFieldReading
 *
 * @description
 * What a form knows of one language of a bilingual field, from which its switch dot is computed.
 */
export interface LocaleFieldReading {
  // #region Properties
  /**
   * Property error
   * @readonly
   *
   * @description
   * Whether the form shows an error on this language.
   *
   * @type {boolean}
   */
  readonly error: boolean;

  /**
   * Property empty
   * @readonly
   *
   * @description
   * Whether this language has no text yet (trimmed, or an empty document).
   *
   * @type {boolean}
   */
  readonly empty: boolean;
  // #endregion
}

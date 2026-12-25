/**
 * Interface FieldError
 * @interface FieldError
 *
 * @description
 * Error of one field of a form, as its schema returns it.
 */
export interface FieldError {
  // #region Properties
  /**
   * Property kind
   * @readonly
   *
   * @description
   * What is wrong: `required`, `maxLength`, `server`…
   *
   * @type {string}
   */
  readonly kind: string;

  /**
   * Property message
   * @readonly
   *
   * @description
   * Sentence shown under the field.
   *
   * @type {string}
   */
  readonly message: string;
  // #endregion
}

/**
 * Interface ServerFieldError
 * @interface ServerFieldError
 *
 * @description
 * Error of a field that the service refused, located by its path in the request.
 */
export interface ServerFieldError {
  // #region Properties
  /**
   * Property field
   * @readonly
   *
   * @description
   * Path of the field, such as `groups.0.usage.en`.
   *
   * @type {string}
   */
  readonly field: string;

  /**
   * Property message
   * @readonly
   *
   * @description
   * Sentence shown under the field.
   *
   * @type {string}
   */
  readonly message: string;
  // #endregion
}

/**
 * Function sentFieldError
 *
 * @description
 * Error the service returned on a field, for as long as the field keeps the value that was sent: the
 * reader who corrects it does not see the refusal of the former value. The keys of the field are read one
 * by one, so that a key may hold a dot (`hero.titleFirst`).
 *
 * @param {readonly (string | number)[]} keys - Keys of the field in the form (`pathKeys()`).
 * @param {unknown} value - Its present value.
 * @param {unknown} sent - Values of the last save, or null when nothing was sent.
 * @param {readonly ServerFieldError[]} errors - Errors of that save.
 *
 * @returns {FieldError | null} The error, or null.
 */
export function sentFieldError(
  keys: readonly (string | number)[],
  value: unknown,
  sent: unknown,
  errors: readonly ServerFieldError[],
): FieldError | null {
  if (sent === null || sent === undefined || errors.length === 0) return null;
  const path: string = keys.join('.');
  const error: ServerFieldError | undefined = errors.find(
    (candidate: ServerFieldError): boolean => candidate.field === path,
  );
  if (!error) return null;
  const before: unknown = keys.reduce<unknown>(
    (current: unknown, key: string | number): unknown =>
      current && typeof current === 'object'
        ? (current as Record<string | number, unknown>)[key]
        : undefined,
    sent,
  );
  return JSON.stringify(before) === JSON.stringify(value)
    ? { kind: 'server', message: error.message }
    : null;
}

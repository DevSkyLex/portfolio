/**
 * Class DomainError
 * @class DomainError
 *
 * @description
 * Represents a contact-domain invariant failure with a stable code and affected field details.
 */
export class DomainError extends Error {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Creates a domain failure for transport mapping and validation feedback.
   * @param {string} code - Stable domain error identifier.
   * @param {string} message - Diagnostic describing the violated rule.
   * @param {readonly string[]} details - Fields associated with the violation.
   */
  public constructor(
    public readonly code: string,
    message: string,
    public readonly details: readonly string[] = [],
  ) {
    super(message);
    this.name = 'DomainError';
  }
  // #endregion
}

/**
 * Class InvalidValueError
 * @class InvalidValueError
 *
 * @description
 * Signals that a supplied domain value does not satisfy its format or bounds.
 */
export class InvalidValueError extends DomainError {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Creates a domain validation error naming the invalid field and its violated constraint.
   * @param {string} field - Name of the invalid input field.
   * @param {string} reason - Constraint explanation included in the error message.
   */
  public constructor(field: string, reason: string) {
    super('contact.invalid-value', `${field}: ${reason}`, [field]);
    this.name = 'InvalidValueError';
  }
  // #endregion
}

/**
 * Class InvalidMailError
 * @class InvalidMailError
 *
 * @description
 * Signals that a reply or a mail template cannot be accepted. Its field names are already those of the
 * request (`subject`, `body.fr`), unlike the ones of a contact message.
 */
export class InvalidMailError extends DomainError {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Creates a validation error naming the request field and its violated constraint.
   * @param {string} field - Request path of the invalid field.
   * @param {string} reason - Constraint explanation included in the error message.
   * @param {string} code - Stable identifier; the default covers every bound and format.
   */
  public constructor(field: string, reason: string, code: string = 'contact.invalid-mail') {
    super(code, `${field}: ${reason}`, [field]);
    this.name = 'InvalidMailError';
  }
  // #endregion
}

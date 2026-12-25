import type { DeliveryFailure } from '@vfortin/contact-domain';

/**
 * Class ApplicationError
 * @class ApplicationError
 *
 * @description
 * Represents an application boundary failure with a stable code for transport mapping.
 */
export class ApplicationError extends Error {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Creates an application failure and preserves its public code and message.
   * @param {string} code - Stable error identifier exposed by the API.
   * @param {string} message - Human-readable diagnostic message.
   */
  public constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApplicationError';
  }
  // #endregion
}

/**
 * Class RateLimitedError
 * @class RateLimitedError
 *
 * @description
 * Signals that the origin has exhausted the contact submission allowance.
 */
export class RateLimitedError extends ApplicationError {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Creates the stable rate-limit failure returned for excess submissions.
   */
  public constructor() {
    super('contact.rate-limited', 'Too many messages sent; try again later.');
    this.name = 'RateLimitedError';
  }
  // #endregion
}

/**
 * Class NotFoundError
 * @class NotFoundError
 *
 * @description
 * Signals that the requested message, reply or template does not exist.
 */
export class NotFoundError extends ApplicationError {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Creates the stable missing-resource failure.
   * @param {string} message - Title naming the missing resource.
   */
  public constructor(message: string = 'Message not found.') {
    super('contact.not-found', message);
    this.name = 'NotFoundError';
  }
  // #endregion
}

/**
 * Class VersionMismatchError
 * @class VersionMismatchError
 *
 * @description
 * Signals that optimistic locking rejected a write because the message or template version has changed.
 */
export class VersionMismatchError extends ApplicationError {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Creates the version conflict failure so the caller can reload the current state.
   * @param {string} message - Title naming the changed resource.
   */
  public constructor(
    message: string = 'The message was modified in the meantime; reload the list.',
  ) {
    super('contact.version-mismatch', message);
    this.name = 'VersionMismatchError';
  }
  // #endregion
}

/**
 * Class MailDeliveryError
 * @class MailDeliveryError
 *
 * @description
 * Refusal of a mail transport, reduced to a failure and a code. The text of the transport is left out on
 * purpose: it can quote an address or the mail, and this error reaches the logs and the database.
 */
export class MailDeliveryError extends ApplicationError {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Describes the refusal and what the outbox should do next.
   * @param {DeliveryFailure} failure - What went wrong.
   * @param {string} reason - Short code of the transport, such as `ETIMEDOUT`.
   * @param {boolean} retryable - Whether another attempt can succeed.
   * @param {Date | null} notBefore - Instant the transport asks to wait for; waiting uses no attempt.
   */
  public constructor(
    public readonly failure: DeliveryFailure,
    reason: string,
    public readonly retryable: boolean,
    public readonly notBefore: Date | null = null,
  ) {
    super('contact.mail-not-sent', `${failure}:${reason}`);
    this.name = 'MailDeliveryError';
  }
  // #endregion
}

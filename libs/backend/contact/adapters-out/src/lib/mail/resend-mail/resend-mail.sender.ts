import {
  MailDeliveryError,
  type MailReceipt,
  type MailSender,
  type OutgoingMail,
} from '@vfortin/contact-application';

/**
 * Constant RESEND_ENDPOINT
 * @readonly
 *
 * @description
 * Address of the sending endpoint; the API has no version in its path.
 *
 * @type {string}
 */
const RESEND_ENDPOINT: string = 'https://api.resend.com/emails';

/**
 * Constant REQUEST_TIMEOUT_MS
 * @readonly
 *
 * @description
 * Time given to one request, well below the lease of the worker.
 *
 * @type {number}
 */
const REQUEST_TIMEOUT_MS: number = 10_000;

/**
 * Interface ResendMailOptions
 * @interface ResendMailOptions
 *
 * @description
 * Account and sender of the mails.
 */
export interface ResendMailOptions {
  // #region Properties
  /**
   * Property apiKey
   * @readonly
   *
   * @description
   * Key restricted to sending from the domain of the site. It is never logged nor returned.
   *
   * @type {string}
   */
  readonly apiKey: string;

  /**
   * Property from
   * @readonly
   *
   * @description
   * Sender, on a domain verified in the account.
   *
   * @type {string}
   */
  readonly from: string;
  // #endregion
}

/**
 * Function nextUtcMidnight
 *
 * @description
 * Gives the instant at which the daily quota starts again.
 * @param {Date} now - Current instant.
 * @returns {Date} Next midnight, UTC.
 */
function nextUtcMidnight(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
}

/**
 * Function readJson
 *
 * @description
 * Reads an answer that may not be JSON, such as the page of an intermediary.
 * @param {Response} response - Answer of the API.
 * @returns {Promise<Record<string, unknown>>} Fields of the answer, empty when it has none.
 */
async function readJson(response: Response): Promise<Record<string, unknown>> {
  const body: unknown = await response.json().catch((): null => null);
  return typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
}

/**
 * Class ResendMailSender
 * @class ResendMailSender
 *
 * @description
 * Sends the mails over the HTTP API of Resend. The key of the mail is its idempotency key: within 24 hours,
 * a repeated request returns the first answer instead of sending twice.
 */
export class ResendMailSender implements MailSender {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Stores the account and the platform functions, which the tests replace.
   * @param {ResendMailOptions} options - Key and sender.
   * @param {typeof fetch} request - HTTP client.
   * @param {() => Date} now - Current instant, for the daily quota.
   */
  public constructor(
    private readonly options: ResendMailOptions,
    private readonly request: typeof fetch = fetch,
    private readonly now: () => Date = (): Date => new Date(),
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method send
   * @method send
   *
   * @description
   * Posts the mail. Recipients are bare addresses, so a name typed by a visitor never reaches a header. The
   * earlier mails of the thread are left out: Resend gives them its own `Message-ID`.
   * @param {OutgoingMail} mail - Complete mail.
   * @returns {Promise<MailReceipt>} Identifier of the mail in the Resend log.
   * @throws {MailDeliveryError} When the API refuses the mail or cannot be reached.
   */
  public async send(mail: OutgoingMail): Promise<MailReceipt> {
    let response: Response;
    try {
      response = await this.request(RESEND_ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.options.apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `contact/${mail.key}`,
          // The API refuses a request without this header (403).
          'User-Agent': 'contact-service/1.0',
        },
        body: JSON.stringify({
          from: this.options.from,
          to: [mail.to.email],
          reply_to: mail.replyTo.email,
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
          headers: mail.headers,
        }),
        redirect: 'error',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error: unknown) {
      const timeout: boolean = error instanceof Error && error.name === 'TimeoutError';
      throw new MailDeliveryError('unreachable', timeout ? 'timeout' : 'network', true);
    }
    const body: Record<string, unknown> = await readJson(response);
    if (!response.ok) {
      throw this.refusal(response.status, body['name']);
    }
    return { providerId: typeof body['id'] === 'string' ? body['id'] : null };
  }

  /**
   * Method refusal
   * @method refusal
   *
   * @description
   * Classifies an error by its documented name; its message is dropped, since it can quote an address.
   * @param {number} status - HTTP status.
   * @param {unknown} name - Error name given by the API.
   * @returns {MailDeliveryError} Refusal for the outbox.
   */
  private refusal(status: number, name: unknown): MailDeliveryError {
    const code: string =
      typeof name === 'string' && /^[a-z_]{1,64}$/.test(name) ? name : `http-${status}`;
    switch (code) {
      case 'daily_quota_exceeded':
        return new MailDeliveryError('quota', code, true, nextUtcMidnight(this.now()));
      case 'monthly_quota_exceeded':
        return new MailDeliveryError('quota', code, false);
      case 'concurrent_idempotent_requests':
        return new MailDeliveryError('uncertain', code, true);
      case 'invalid_idempotent_request':
        // An earlier attempt was accepted with another payload: the mail may have been delivered.
        return new MailDeliveryError('uncertain', code, false);
      default:
        if (status === 409) {
          // On this endpoint the idempotency key is what conflicts: the mail may have been accepted.
          return new MailDeliveryError('uncertain', code, true);
        }
        return status >= 500 || status === 429 || status === 408
          ? new MailDeliveryError('unreachable', code, true)
          : new MailDeliveryError('rejected', code, false);
    }
  }
  // #endregion
}

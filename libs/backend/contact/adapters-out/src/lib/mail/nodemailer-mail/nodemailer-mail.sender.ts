import {
  MailDeliveryError,
  type MailReceipt,
  type MailSender,
  type OutgoingMail,
} from '@vfortin/contact-application';
import { createTransport, type Transporter } from 'nodemailer';

/**
 * Interface SmtpMailOptions
 * @interface SmtpMailOptions
 *
 * @description
 * SMTP server and sender of the mails.
 */
export interface SmtpMailOptions {
  // #region Properties
  /**
   * Property url
   * @readonly
   *
   * @description
   * SMTP or SMTPS URL for delivery, or `json:` for non-delivery development logging.
   *
   * @type {string}
   */
  readonly url: string;

  /**
   * Property from
   * @readonly
   *
   * @description
   * Technical sender identity used in outgoing mails and their message IDs.
   *
   * @type {string}
   */
  readonly from: string;
  // #endregion
}

/**
 * Function deliveryError
 *
 * @description
 * Reduces a Nodemailer error to its code. Its message quotes the answer of the server, often with the
 * address. Only a refusal of this very mail is final: a refused login is usually a setting the owner fixes.
 * @param {unknown} error - Rejection of Nodemailer.
 * @returns {MailDeliveryError} Error without any text of the server.
 */
function deliveryError(error: unknown): MailDeliveryError {
  const { code, responseCode } = (error ?? {}) as { code?: unknown; responseCode?: unknown };
  const name: string =
    typeof code === 'string' && /^[A-Z][A-Z_]{1,31}$/.test(code) ? code : 'UNKNOWN';
  const status: number | null = typeof responseCode === 'number' ? responseCode : null;
  const rejected: boolean =
    (name === 'EENVELOPE' || name === 'EMESSAGE') && status !== null && status >= 500;
  return new MailDeliveryError(
    rejected ? 'rejected' : 'unreachable',
    status === null ? name : `${name}-${status}`,
    !rejected,
  );
}

/**
 * Class NodemailerMailSender
 * @class NodemailerMailSender
 *
 * @description
 * Delivers mails through SMTP or logs a non-delivery JSON transport in development.
 */
export class NodemailerMailSender implements MailSender {
  // #region Properties
  /**
   * Property transport
   * @readonly
   *
   * @description
   * Nodemailer transport configured once for this sender instance.
   *
   * @type {Transporter}
   */
  private readonly transport: Transporter;

  /**
   * Property domain
   * @readonly
   *
   * @description
   * Domain extracted from the technical sender address for stable message IDs.
   *
   * @type {string}
   */
  private readonly domain: string;
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Creates a configured Nodemailer transport and derives the domain used for message IDs.
   * @param {SmtpMailOptions} options - SMTP URL and sender address.
   * @param {(line: string) => void} log - Logger used only when the JSON development transport is selected.
   */
  public constructor(
    private readonly options: SmtpMailOptions,
    private readonly log: (line: string) => void = (): void => undefined,
  ) {
    this.transport =
      options.url === 'json:'
        ? createTransport({ jsonTransport: true })
        : createTransport({
            url: options.url,
            // Well below the worker's lease (5 min), so a hung server does not lead to a double send.
            connectionTimeout: 10_000,
            greetingTimeout: 10_000,
            socketTimeout: 30_000,
          });
    this.domain = /@([^>\s]+)/.exec(options.from)?.[1] ?? 'localhost';
  }
  // #endregion

  // #region Methods
  /**
   * Method send
   * @method send
   *
   * @description
   * Sends the mail with an identifier derived from its key; the JSON transport logs without delivering.
   * @param {OutgoingMail} mail - Complete mail.
   * @returns {Promise<MailReceipt>} Receipt without identifier: SMTP gives none that can be looked up.
   * @throws {MailDeliveryError} When the server refuses the mail or cannot be reached.
   */
  public async send(mail: OutgoingMail): Promise<MailReceipt> {
    const thread: string[] = mail.thread.map((key): string => this.messageId(key));
    try {
      await this.transport.sendMail({
        from: this.options.from,
        to: { name: mail.to.name, address: mail.to.email },
        replyTo: { name: mail.replyTo.name, address: mail.replyTo.email },
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        headers: { ...mail.headers },
        // Same ID on every attempt: delivery is at least once, and a mail client may group or
        // deduplicate a repeated send by this ID (not guaranteed).
        messageId: this.messageId(mail.key),
        ...(thread.length === 0 ? {} : { inReplyTo: thread.at(-1), references: thread }),
      });
    } catch (error: unknown) {
      throw deliveryError(error);
    }
    if (this.options.url === 'json:') {
      this.log(`Mail not sent (json: transport): ${mail.key}`);
    }
    return { providerId: null };
  }

  /**
   * Method messageId
   * @method messageId
   *
   * @description
   * Builds the `Message-ID` of a mail, for itself and for the mails that follow it.
   * @param {string} key - Key of the mail.
   * @returns {string} Identifier in angle brackets.
   */
  private messageId(key: string): string {
    return `<${key}@${this.domain}>`;
  }
  // #endregion
}

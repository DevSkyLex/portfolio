/**
 * Interface MailParty
 * @interface MailParty
 *
 * @description
 * Display name and address of one side of a mail.
 */
export interface MailParty {
  // #region Properties
  /**
   * Property name
   * @readonly
   *
   * @description
   * Single-line display name; empty when only the address is known.
   *
   * @type {string}
   */
  readonly name: string;

  /**
   * Property email
   * @readonly
   *
   * @description
   * Bare address.
   *
   * @type {string}
   */
  readonly email: string;
  // #endregion
}

/**
 * Interface MailContent
 * @interface MailContent
 *
 * @description
 * Complete mail as it leaves the service. A job stores it when it is queued, so every attempt sends the same bytes.
 */
export interface MailContent {
  // #region Properties
  /**
   * Property to
   * @readonly
   *
   * @description
   * Only recipient of the mail.
   *
   * @type {MailParty}
   */
  readonly to: MailParty;

  /**
   * Property replyTo
   * @readonly
   *
   * @description
   * Mailbox that receives the answer to this mail.
   *
   * @type {MailParty}
   */
  readonly replyTo: MailParty;

  /**
   * Property subject
   * @readonly
   *
   * @description
   * Single-line subject.
   *
   * @type {string}
   */
  readonly subject: string;

  /**
   * Property html
   * @readonly
   *
   * @description
   * Complete HTML document.
   *
   * @type {string}
   */
  readonly html: string;

  /**
   * Property text
   * @readonly
   *
   * @description
   * Plain-text alternative with the same content.
   *
   * @type {string}
   */
  readonly text: string;

  /**
   * Property headers
   * @readonly
   *
   * @description
   * Additional headers, such as `Auto-Submitted`; never built from a visitor's input.
   *
   * @type {Readonly<Record<string, string>>}
   */
  readonly headers: Readonly<Record<string, string>>;

  /**
   * Property thread
   * @readonly
   *
   * @description
   * Keys of the earlier mails of the conversation, oldest first; the last one is the parent.
   *
   * @type {readonly string[]}
   */
  readonly thread: readonly string[];
  // #endregion
}

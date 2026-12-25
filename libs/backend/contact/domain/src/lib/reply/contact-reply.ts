import { InvalidMailError } from '@internal/contact-domain/lib/errors/domain-error';
import { plainText, singleLine } from '@internal/contact-domain/lib/mail/mail-text';

/**
 * Constant REPLY_SUBJECT_MAX_LENGTH
 * @readonly
 *
 * @description
 * Maximum length of the subject of a reply or of a template, in characters.
 *
 * @type {number}
 */
export const REPLY_SUBJECT_MAX_LENGTH: number = 200;

/**
 * Constant REPLY_BODY_MAX_LENGTH
 * @readonly
 *
 * @description
 * Maximum length of the body of a reply or of a template, in characters.
 *
 * @type {number}
 */
export const REPLY_BODY_MAX_LENGTH: number = 5000;

/**
 * Interface ContactReplyProps
 * @interface ContactReplyProps
 *
 * @description
 * Persisted reply of the owner; its delivery state belongs to the outbox job that carries it.
 */
export interface ContactReplyProps {
  // #region Properties
  /**
   * Property id
   * @readonly
   *
   * @description
   * Stable identifier of the reply.
   *
   * @type {string}
   */
  readonly id: string;

  /**
   * Property messageId
   * @readonly
   *
   * @description
   * Message answered by this reply; both are erased together.
   *
   * @type {string}
   */
  readonly messageId: string;

  /**
   * Property subject
   * @readonly
   *
   * @description
   * Single-line subject as sent.
   *
   * @type {string}
   */
  readonly subject: string;

  /**
   * Property body
   * @readonly
   *
   * @description
   * Plain text as written: a `{{…}}` in it is ordinary text, never a variable.
   *
   * @type {string}
   */
  readonly body: string;

  /**
   * Property createdAt
   * @readonly
   *
   * @description
   * Instant at which the reply was accepted and queued.
   *
   * @type {Date}
   */
  readonly createdAt: Date;
  // #endregion
}

/**
 * Class ContactReply
 * @class ContactReply
 *
 * @description
 * Immutable reply to a contact message, checked once when the owner sends it.
 */
export class ContactReply {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Stores a validated or rehydrated reply.
   * @param {ContactReplyProps} props - Complete reply state.
   */
  private constructor(private readonly props: ContactReplyProps) {}
  // #endregion

  // #region Methods
  /**
   * Method compose
   * @method compose
   *
   * @description
   * Normalizes and checks the text of a new reply.
   * @param {ContactReplyProps} input - Reply as typed, with its generated identifier and instant.
   * @returns {ContactReply} Reply ready to be stored and queued.
   * @throws {InvalidMailError} When the subject or the body is empty or too long.
   */
  public static compose(input: ContactReplyProps): ContactReply {
    const subject: string = singleLine(input.subject);
    if (subject.length === 0 || subject.length > REPLY_SUBJECT_MAX_LENGTH) {
      throw new InvalidMailError('subject', `between 1 and ${REPLY_SUBJECT_MAX_LENGTH} characters`);
    }
    const body: string = plainText(input.body);
    if (body.length === 0 || body.length > REPLY_BODY_MAX_LENGTH) {
      throw new InvalidMailError('body', `between 1 and ${REPLY_BODY_MAX_LENGTH} characters`);
    }
    return new ContactReply({ ...input, subject, body });
  }

  /**
   * Method rehydrate
   * @method rehydrate
   *
   * @description
   * Reconstructs a stored reply without checking it again.
   * @param {ContactReplyProps} props - Persisted reply.
   * @returns {ContactReply} Rehydrated reply.
   */
  public static rehydrate(props: ContactReplyProps): ContactReply {
    return new ContactReply(props);
  }

  /**
   * Method id
   * @method id
   *
   * @description
   * Returns the identifier of the reply.
   * @returns {string} Reply identifier.
   */
  public get id(): string {
    return this.props.id;
  }

  /**
   * Method snapshot
   * @method snapshot
   *
   * @description
   * Returns a copy of the persisted fields.
   * @returns {ContactReplyProps} Persistable reply.
   */
  public snapshot(): ContactReplyProps {
    return { ...this.props };
  }
  // #endregion
}

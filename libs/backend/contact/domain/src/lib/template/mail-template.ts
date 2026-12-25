import { InvalidMailError } from '@internal/contact-domain/lib/errors/domain-error';
import { plainText, singleLine } from '@internal/contact-domain/lib/mail/mail-text';
import {
  REPLY_BODY_MAX_LENGTH,
  REPLY_SUBJECT_MAX_LENGTH,
} from '@internal/contact-domain/lib/reply/contact-reply';

/**
 * Type MailTemplateKind
 * @type MailTemplateKind
 *
 * @description
 * Use of a template: the mail to the owner, the automatic acknowledgement, or a starting text for a reply.
 *
 * @type {'notification' | 'acknowledgement' | 'reply'}
 */
export type MailTemplateKind = 'notification' | 'acknowledgement' | 'reply';

/**
 * Constant MAIL_TEMPLATE_VARIABLES
 * @readonly
 *
 * @description
 * Variables each kind can use. The acknowledgement has no text of the visitor: anyone can type somebody
 * else's address in the form, and the site must not carry a message of theirs to it.
 *
 * @type {Readonly<Record<MailTemplateKind, readonly string[]>>}
 */
export const MAIL_TEMPLATE_VARIABLES: Readonly<Record<MailTemplateKind, readonly string[]>> = {
  notification: ['name', 'company', 'email', 'subject', 'message', 'date', 'locale'],
  acknowledgement: ['subject', 'date', 'site'],
  reply: ['name', 'company', 'subject', 'date'],
};

/**
 * Constant TEMPLATE_NAME_MAX_LENGTH
 * @readonly
 *
 * @description
 * Maximum length of the name of a template, in characters.
 *
 * @type {number}
 */
export const TEMPLATE_NAME_MAX_LENGTH: number = 80;

/**
 * Constant TEMPLATE_VARIABLE
 * @readonly
 *
 * @description
 * One `{{variable}}`, spaces allowed around the name.
 *
 * @type {RegExp}
 */
export const TEMPLATE_VARIABLE: RegExp = /\{\{\s*([a-z]+)\s*\}\}/g;

/**
 * Interface LocalizedMailText
 * @interface LocalizedMailText
 *
 * @description
 * Text of a template in both languages; the owner's notification has no English text.
 */
export interface LocalizedMailText {
  // #region Properties
  /**
   * Property fr
   * @readonly
   *
   * @description
   * French text.
   *
   * @type {string}
   */
  readonly fr: string;

  /**
   * Property en
   * @readonly
   *
   * @description
   * English text, `null` for the notification only.
   *
   * @type {string | null}
   */
  readonly en: string | null;
  // #endregion
}

/**
 * Interface MailTemplateText
 * @interface MailTemplateText
 *
 * @description
 * Fields of a template that the owner edits.
 */
export interface MailTemplateText {
  // #region Properties
  /**
   * Property name
   * @readonly
   *
   * @description
   * Name shown in the administration.
   *
   * @type {string}
   */
  readonly name: string;

  /**
   * Property enabled
   * @readonly
   *
   * @description
   * Whether the acknowledgement is sent, or a reply template offered; the notification is always enabled.
   *
   * @type {boolean}
   */
  readonly enabled: boolean;

  /**
   * Property subject
   * @readonly
   *
   * @description
   * Subject line, with variables.
   *
   * @type {LocalizedMailText}
   */
  readonly subject: LocalizedMailText;

  /**
   * Property body
   * @readonly
   *
   * @description
   * Plain text with variables; a blank line starts a paragraph.
   *
   * @type {LocalizedMailText}
   */
  readonly body: LocalizedMailText;
  // #endregion
}

/**
 * Interface MailTemplateProps
 * @interface MailTemplateProps
 *
 * @description
 * Complete state of a template.
 */
export interface MailTemplateProps extends MailTemplateText {
  // #region Properties
  /**
   * Property id
   * @readonly
   *
   * @description
   * Stable identifier; a stored row with the identifier of a built-in template replaces its text.
   *
   * @type {string}
   */
  readonly id: string;

  /**
   * Property kind
   * @readonly
   *
   * @description
   * Use of the template, fixed for its whole life.
   *
   * @type {MailTemplateKind}
   */
  readonly kind: MailTemplateKind;

  /**
   * Property position
   * @readonly
   *
   * @description
   * Rank among the templates of the same kind.
   *
   * @type {number}
   */
  readonly position: number;

  /**
   * Property updatedAt
   * @readonly
   *
   * @description
   * Instant of the last save, or `null` for a built-in text that was never changed.
   *
   * @type {Date | null}
   */
  readonly updatedAt: Date | null;

  /**
   * Property version
   * @readonly
   *
   * @description
   * Optimistic-lock version; 0 while nothing is stored.
   *
   * @type {number}
   */
  readonly version: number;
  // #endregion
}

/**
 * Function checkVariables
 *
 * @description
 * Refuses a variable the kind does not have and any leftover brace pair, which would be sent as typed.
 * @param {MailTemplateKind} kind - Use of the text.
 * @param {string} field - Request path reported on failure.
 * @param {string} text - Subject or body to check.
 * @returns {void}
 * @throws {InvalidMailError} When the text has an unknown or malformed variable.
 */
export function checkVariables(kind: MailTemplateKind, field: string, text: string): void {
  const known: readonly string[] = MAIL_TEMPLATE_VARIABLES[kind];
  const rest: string = text.replace(TEMPLATE_VARIABLE, (match: string, name: string): string =>
    known.includes(name) ? '' : match,
  );
  if (/\{\{|\}\}/.test(rest)) {
    throw new InvalidMailError(
      field,
      `unknown variable; available: ${known.map((name): string => `{{${name}}}`).join(', ')}`,
      'contact.unknown-variable',
    );
  }
}

/**
 * Function bounded
 *
 * @description
 * Checks the length of one text of a template.
 * @param {string} field - Request path reported on failure.
 * @param {string} text - Normalized text.
 * @param {number} max - Maximum length.
 * @returns {string} The same text.
 * @throws {InvalidMailError} When the text is empty or too long.
 */
function bounded(field: string, text: string, max: number): string {
  if (text.length === 0 || text.length > max) {
    throw new InvalidMailError(field, `between 1 and ${max} characters`);
  }
  return text;
}

/**
 * Function localized
 *
 * @description
 * Normalizes and checks both languages of a subject or a body.
 * @param {MailTemplateKind} kind - Use of the template, which decides the languages and the variables.
 * @param {'subject' | 'body'} field - Field being checked.
 * @param {LocalizedMailText} text - Text as typed.
 * @returns {LocalizedMailText} Accepted text.
 * @throws {InvalidMailError} When a language is missing, too long or uses an unknown variable.
 */
function localized(
  kind: MailTemplateKind,
  field: 'subject' | 'body',
  text: LocalizedMailText,
): LocalizedMailText {
  const accept: (locale: 'fr' | 'en', value: string) => string = (
    locale: 'fr' | 'en',
    value: string,
  ): string => {
    const path: string = `${field}.${locale}`;
    const accepted: string =
      field === 'subject'
        ? bounded(path, singleLine(value), REPLY_SUBJECT_MAX_LENGTH)
        : bounded(path, plainText(value), REPLY_BODY_MAX_LENGTH);
    checkVariables(kind, path, accepted);
    return accepted;
  };
  return {
    fr: accept('fr', text.fr),
    en: kind === 'notification' ? null : accept('en', text.en ?? ''),
  };
}

/**
 * Class MailTemplate
 * @class MailTemplate
 *
 * @description
 * Text of a mail the owner can edit. An accepted template only holds variables its kind can fill.
 */
export class MailTemplate {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Stores an accepted or rehydrated template.
   * @param {MailTemplateProps} props - Complete template state.
   */
  private constructor(private readonly props: MailTemplateProps) {}
  // #endregion

  // #region Methods
  /**
   * Method create
   * @method create
   *
   * @description
   * Creates a reply template of the owner; the other kinds only have their built-in template.
   * @param {string} id - Generated identifier.
   * @param {MailTemplateText} text - Text as typed.
   * @param {number} position - Rank after the existing reply templates.
   * @param {Date} now - Instant of the creation.
   * @returns {MailTemplate} Template not stored yet (version 0).
   * @throws {InvalidMailError} When a field is refused.
   */
  public static create(
    id: string,
    text: MailTemplateText,
    position: number,
    now: Date,
  ): MailTemplate {
    return new MailTemplate({
      id,
      kind: 'reply',
      position,
      ...text,
      updatedAt: null,
      version: 0,
    }).revise(text, now);
  }

  /**
   * Method rehydrate
   * @method rehydrate
   *
   * @description
   * Reconstructs a stored or built-in template without checking it again.
   * @param {MailTemplateProps} props - Complete template state.
   * @returns {MailTemplate} Rehydrated template.
   */
  public static rehydrate(props: MailTemplateProps): MailTemplate {
    return new MailTemplate(props);
  }

  /**
   * Method id
   * @method id
   *
   * @description
   * Returns the identifier of the template.
   * @returns {string} Template identifier.
   */
  public get id(): string {
    return this.props.id;
  }

  /**
   * Method version
   * @method version
   *
   * @description
   * Returns the optimistic-lock version, 0 while nothing is stored.
   * @returns {number} Current version.
   */
  public get version(): number {
    return this.props.version;
  }

  /**
   * Method revise
   * @method revise
   *
   * @description
   * Replaces the editable fields after checking them.
   * @param {MailTemplateText} text - Text as typed.
   * @param {Date} now - Instant of the change.
   * @returns {MailTemplate} Revised template, with the version it was read with.
   * @throws {InvalidMailError} When a field is refused or the notification would be disabled.
   */
  public revise(text: MailTemplateText, now: Date): MailTemplate {
    const { kind } = this.props;
    if (kind === 'notification' && !text.enabled) {
      throw new InvalidMailError('enabled', 'the notification cannot be disabled');
    }
    return new MailTemplate({
      ...this.props,
      name: bounded('name', singleLine(text.name), TEMPLATE_NAME_MAX_LENGTH),
      enabled: text.enabled,
      subject: localized(kind, 'subject', text.subject),
      body: localized(kind, 'body', text.body),
      updatedAt: now,
    });
  }

  /**
   * Method snapshot
   * @method snapshot
   *
   * @description
   * Returns a copy of the complete template.
   * @returns {MailTemplateProps} Persistable template.
   */
  public snapshot(): MailTemplateProps {
    return { ...this.props };
  }
  // #endregion
}

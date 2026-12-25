import type { MailTemplateKind } from '@internal/contact-web-data-access/lib/models/admin-mail/mail-template-kind.type';
import type { MailText } from '@internal/contact-web-data-access/lib/models/admin-mail/mail-text.interface';

/**
 * Interface AdminMailTemplate
 * @interface AdminMailTemplate
 *
 * @description
 * Template with what the editor needs to know about it.
 */
export interface AdminMailTemplate {
  // #region Properties
  /**
   * Property id
   * @readonly
   *
   * @description
   * Template identifier.
   *
   * @type {string}
   */
  readonly id: string;

  /**
   * Property kind
   * @readonly
   *
   * @description
   * Use of the template.
   *
   * @type {MailTemplateKind}
   */
  readonly kind: MailTemplateKind;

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
   * Whether the template is used or offered.
   *
   * @type {boolean}
   */
  readonly enabled: boolean;

  /**
   * Property subject
   * @readonly
   *
   * @description
   * Subject with its variables.
   *
   * @type {Readonly<MailText>}
   */
  readonly subject: Readonly<MailText>;

  /**
   * Property body
   * @readonly
   *
   * @description
   * Plain text with its variables.
   *
   * @type {Readonly<MailText>}
   */
  readonly body: Readonly<MailText>;

  /**
   * Property builtIn
   * @readonly
   *
   * @description
   * Whether deleting it brings the shipped text back instead of removing it.
   *
   * @type {boolean}
   */
  readonly builtIn: boolean;

  /**
   * Property variables
   * @readonly
   *
   * @description
   * Names accepted between double braces.
   *
   * @type {readonly string[]}
   */
  readonly variables: readonly string[];

  /**
   * Property updatedAt
   * @readonly
   *
   * @description
   * ISO time of the last change; `null` for the shipped text.
   *
   * @type {string | null}
   */
  readonly updatedAt: string | null;

  /**
   * Property version
   * @readonly
   *
   * @description
   * Observed version sent in `If-Match`; 0 for the shipped text.
   *
   * @type {number}
   */
  readonly version: number;
  // #endregion
}

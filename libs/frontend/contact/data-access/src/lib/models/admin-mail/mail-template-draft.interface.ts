import type { MailText } from '@internal/contact-web-data-access/lib/models/admin-mail/mail-text.interface';

/**
 * Interface MailTemplateDraft
 * @interface MailTemplateDraft
 *
 * @description
 * Editable fields of a template.
 */
export interface MailTemplateDraft {
  // #region Properties
  /**
   * Property name
   *
   * @description
   * Name shown in the administration.
   *
   * @type {string}
   */
  name: string;

  /**
   * Property enabled
   *
   * @description
   * Whether the template is used or offered.
   *
   * @type {boolean}
   */
  enabled: boolean;

  /**
   * Property subject
   *
   * @description
   * Subject with its variables.
   *
   * @type {MailText}
   */
  subject: MailText;

  /**
   * Property body
   *
   * @description
   * Plain text with its variables.
   *
   * @type {MailText}
   */
  body: MailText;
  // #endregion
}

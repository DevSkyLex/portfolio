import type { MailTemplateKind } from '@internal/contact-web-data-access/lib/models/admin-mail/mail-template-kind.type';

/**
 * Interface MailSample
 * @interface MailSample
 *
 * @description
 * Text being edited, in one language, to preview or to test.
 */
export interface MailSample {
  // #region Properties
  /**
   * Property kind
   * @readonly
   *
   * @description
   * Use of the text, which decides its variables.
   *
   * @type {MailTemplateKind}
   */
  readonly kind: MailTemplateKind;

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Language to render.
   *
   * @type {'fr' | 'en'}
   */
  readonly locale: 'fr' | 'en';

  /**
   * Property subject
   * @readonly
   *
   * @description
   * Subject with its variables.
   *
   * @type {string}
   */
  readonly subject: string;

  /**
   * Property body
   * @readonly
   *
   * @description
   * Plain text with its variables.
   *
   * @type {string}
   */
  readonly body: string;
  // #endregion
}

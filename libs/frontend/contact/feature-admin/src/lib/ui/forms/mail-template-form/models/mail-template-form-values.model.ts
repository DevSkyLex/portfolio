/**
 * Interface MailTemplateFormValues
 * @interface MailTemplateFormValues
 *
 * @description
 * Values of the template form: every kind of mail has them all, and the form shows those that its kind lets
 * the owner change.
 */
export interface MailTemplateFormValues {
  // #region Properties
  /**
   * Property name
   *
   * @description
   * Name of a reply template, seen in the administration only.
   *
   * @type {string}
   */
  name: string;

  /**
   * Property enabled
   *
   * @description
   * Whether the acknowledgement is sent, or the reply template offered.
   *
   * @type {boolean}
   */
  enabled: boolean;

  /**
   * Property subject
   *
   * @description
   * Subject per language; the English one stays empty for the notification, which is French only.
   *
   * @type {{ fr: string; en: string }}
   */
  subject: { fr: string; en: string };

  /**
   * Property body
   *
   * @description
   * Plain text of the mail per language, whose line breaks are kept.
   *
   * @type {{ fr: string; en: string }}
   */
  body: { fr: string; en: string };
  // #endregion
}

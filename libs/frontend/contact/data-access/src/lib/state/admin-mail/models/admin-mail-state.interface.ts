import type { CallState } from '@vfortin/web-http';
import type { AdminMailSettings } from '@internal/contact-web-data-access/lib/models/admin-mail/admin-mail-settings.interface';
import type { AdminMailTemplate } from '@internal/contact-web-data-access/lib/models/admin-mail/admin-mail-template.interface';

/**
 * Interface AdminMailState
 * @interface AdminMailState
 *
 * @description
 * Settings and templates of the mails, with their read and write calls.
 */
export interface AdminMailState {
  // #region Properties
  /**
   * Property settings
   * @readonly
   *
   * @description
   * Active transport and addresses, `null` until they answer.
   *
   * @type {AdminMailSettings | null}
   */
  readonly settings: AdminMailSettings | null;

  /**
   * Property templates
   * @readonly
   *
   * @description
   * Notification, acknowledgement, then the reply templates in order.
   *
   * @type {readonly AdminMailTemplate[]}
   */
  readonly templates: readonly AdminMailTemplate[];

  /**
   * Property loadCallState
   * @readonly
   *
   * @description
   * Reading of the settings and the templates.
   *
   * @type {CallState}
   */
  readonly loadCallState: CallState;

  /**
   * Property writeCallState
   * @readonly
   *
   * @description
   * Latest creation, save or deletion.
   *
   * @type {CallState}
   */
  readonly writeCallState: CallState;
  // #endregion
}

import type { CallState } from '@vfortin/web-http';
import type { RenderedMail } from '@internal/contact-web-data-access/lib/models/admin-mail/rendered-mail.interface';

/**
 * Interface AdminMailPreviewState
 * @interface AdminMailPreviewState
 *
 * @description
 * Rendering of the text being edited and its test send.
 */
export interface AdminMailPreviewState {
  // #region Properties
  /**
   * Property preview
   * @readonly
   *
   * @description
   * Last rendering, kept while a newer one is prepared.
   *
   * @type {RenderedMail | null}
   */
  readonly preview: RenderedMail | null;

  /**
   * Property previewCallState
   * @readonly
   *
   * @description
   * Latest rendering; an unknown variable is a field error.
   *
   * @type {CallState}
   */
  readonly previewCallState: CallState;

  /**
   * Property testCallState
   * @readonly
   *
   * @description
   * Latest test send.
   *
   * @type {CallState}
   */
  readonly testCallState: CallState;
  // #endregion
}

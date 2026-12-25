import { checkVariables } from '@vfortin/contact-domain';
import {
  composeSample,
  type MailPreviewRequest,
} from '@internal/contact-application/lib/mail/mail-composer';
import type { RenderedMail } from '@internal/contact-application/lib/mail/mail-renderer';
import type { MailSettings } from '@internal/contact-application/lib/mail/mail-settings';

/**
 * Class PreviewMail
 * @class PreviewMail
 *
 * @description
 * Shows a text being edited as the mail it will become, with the values of a fictional message.
 */
export class PreviewMail {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Stores the address of the site.
   * @param {MailSettings} settings - Address of the site.
   */
  public constructor(private readonly settings: MailSettings) {}
  // #endregion

  // #region Methods
  /**
   * Method execute
   * @method execute
   *
   * @description
   * Checks the variables, then renders the mail.
   * @param {MailPreviewRequest} request - Text being edited.
   * @returns {RenderedMail} Subject and both bodies.
   * @throws {InvalidMailError} When a variable is unknown.
   */
  public execute(request: MailPreviewRequest): RenderedMail {
    checkVariables(request.kind, 'subject', request.subject);
    checkVariables(request.kind, 'body', request.body);
    return composeSample(request, this.settings);
  }
  // #endregion
}

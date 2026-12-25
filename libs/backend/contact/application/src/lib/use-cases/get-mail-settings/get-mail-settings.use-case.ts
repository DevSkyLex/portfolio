import {
  ACKNOWLEDGEMENT_TEMPLATE_ID,
  findTemplate,
} from '@internal/contact-application/lib/mail/built-in-templates';
import type { MailSettings } from '@internal/contact-application/lib/mail/mail-settings';
import type { MailTemplateRepository } from '@internal/contact-application/lib/ports/contact/contact.ports';

/**
 * Class GetMailSettings
 * @class GetMailSettings
 *
 * @description
 * Reads how the mails leave the service; the configuration is changed by a deployment, never from the administration.
 */
export class GetMailSettings {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Stores the configuration and the templates.
   * @param {MailTemplateRepository} templates - Stored templates.
   * @param {MailSettings} settings - Configured transport and addresses.
   */
  public constructor(
    private readonly templates: MailTemplateRepository,
    private readonly settings: MailSettings,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method execute
   * @method execute
   *
   * @description
   * Adds to the configuration whether the acknowledgement is sent.
   * @returns {Promise<MailSettings & { readonly acknowledgement: boolean }>} Settings to show.
   */
  public async execute(): Promise<MailSettings & { readonly acknowledgement: boolean }> {
    const acknowledgement: boolean =
      findTemplate(await this.templates.list(), ACKNOWLEDGEMENT_TEMPLATE_ID)?.snapshot().enabled ===
      true;
    return { ...this.settings, acknowledgement };
  }
  // #endregion
}

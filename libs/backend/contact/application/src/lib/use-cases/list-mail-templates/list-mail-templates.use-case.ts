import type { MailTemplate } from '@vfortin/contact-domain';
import { mergeTemplates } from '@internal/contact-application/lib/mail/built-in-templates';
import type { MailTemplateRepository } from '@internal/contact-application/lib/ports/contact/contact.ports';

/**
 * Class ListMailTemplates
 * @class ListMailTemplates
 *
 * @description
 * Reads every template: the built-in texts, replaced by the ones the owner saved.
 */
export class ListMailTemplates {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Stores the repository.
   * @param {MailTemplateRepository} templates - Stored templates.
   */
  public constructor(private readonly templates: MailTemplateRepository) {}
  // #endregion

  // #region Methods
  /**
   * Method execute
   * @method execute
   *
   * @description
   * Lists the templates by kind then position.
   * @returns {Promise<MailTemplate[]>} Every template.
   */
  public async execute(): Promise<MailTemplate[]> {
    return mergeTemplates(await this.templates.list());
  }
  // #endregion
}

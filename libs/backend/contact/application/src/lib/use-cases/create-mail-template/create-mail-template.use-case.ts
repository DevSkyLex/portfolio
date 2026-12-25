import { MailTemplate, type MailTemplateText } from '@vfortin/contact-domain';
import { mergeTemplates } from '@internal/contact-application/lib/mail/built-in-templates';
import type {
  Clock,
  IdGenerator,
  MailTemplateRepository,
} from '@internal/contact-application/lib/ports/contact/contact.ports';

/**
 * Class CreateMailTemplate
 * @class CreateMailTemplate
 *
 * @description
 * Adds a reply template after the existing ones.
 */
export class CreateMailTemplate {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Stores the ports.
   * @param {MailTemplateRepository} templates - Stored templates.
   * @param {Clock} clock - Instant of the creation.
   * @param {IdGenerator} ids - Identifier of the template.
   */
  public constructor(
    private readonly templates: MailTemplateRepository,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method execute
   * @method execute
   *
   * @description
   * Checks and stores the template.
   * @param {MailTemplateText} text - Text typed by the owner.
   * @returns {Promise<{ template: MailTemplate; version: number }>} Stored template.
   * @throws {InvalidMailError} When a field is refused.
   */
  public async execute(
    text: MailTemplateText,
  ): Promise<{ template: MailTemplate; version: number }> {
    const last: number = Math.max(
      ...mergeTemplates(await this.templates.list()).map(
        (template): number => template.snapshot().position,
      ),
    );
    const template: MailTemplate = MailTemplate.create(
      this.ids.next(),
      text,
      last + 1,
      this.clock.now(),
    );
    return { template, version: await this.templates.save(template, 0) };
  }
  // #endregion
}

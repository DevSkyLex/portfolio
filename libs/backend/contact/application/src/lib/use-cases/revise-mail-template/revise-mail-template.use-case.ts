import type { MailTemplate, MailTemplateText } from '@vfortin/contact-domain';
import {
  NotFoundError,
  VersionMismatchError,
} from '@internal/contact-application/lib/errors/application-error';
import { findTemplate } from '@internal/contact-application/lib/mail/built-in-templates';
import type {
  Clock,
  MailTemplateRepository,
} from '@internal/contact-application/lib/ports/contact/contact.ports';

/**
 * Class ReviseMailTemplate
 * @class ReviseMailTemplate
 *
 * @description
 * Saves the text of a template; the first change of a built-in one stores it.
 */
export class ReviseMailTemplate {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Stores the ports.
   * @param {MailTemplateRepository} templates - Stored templates.
   * @param {Clock} clock - Instant of the change.
   */
  public constructor(
    private readonly templates: MailTemplateRepository,
    private readonly clock: Clock,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method execute
   * @method execute
   *
   * @description
   * Checks and stores the new text.
   * @param {string} id - Template identifier.
   * @param {number} expectedVersion - Version read before editing, 0 for an untouched built-in text.
   * @param {MailTemplateText} text - Text typed by the owner.
   * @returns {Promise<{ template: MailTemplate; version: number }>} Stored template.
   * @throws {NotFoundError} When the template does not exist.
   * @throws {VersionMismatchError} When it changed since it was read.
   * @throws {InvalidMailError} When a field is refused.
   */
  public async execute(
    id: string,
    expectedVersion: number,
    text: MailTemplateText,
  ): Promise<{ template: MailTemplate; version: number }> {
    const current: MailTemplate | null = findTemplate(await this.templates.list(), id);
    if (current === null) {
      throw new NotFoundError('Template not found.');
    }
    if (current.version !== expectedVersion) {
      throw new VersionMismatchError('The template was modified in the meantime; reload it.');
    }
    const template: MailTemplate = current.revise(text, this.clock.now());
    return { template, version: await this.templates.save(template, expectedVersion) };
  }
  // #endregion
}

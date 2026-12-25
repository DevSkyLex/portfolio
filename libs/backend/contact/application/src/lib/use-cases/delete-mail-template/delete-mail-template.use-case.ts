import type { MailTemplate } from '@vfortin/contact-domain';
import {
  NotFoundError,
  VersionMismatchError,
} from '@internal/contact-application/lib/errors/application-error';
import { findTemplate } from '@internal/contact-application/lib/mail/built-in-templates';
import type { MailTemplateRepository } from '@internal/contact-application/lib/ports/contact/contact.ports';

/**
 * Class DeleteMailTemplate
 * @class DeleteMailTemplate
 *
 * @description
 * Removes a template of the owner, or brings the built-in text back.
 */
export class DeleteMailTemplate {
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
   * Deletes the stored row; an untouched built-in template has none, which is already the wanted state.
   * @param {string} id - Template identifier.
   * @param {number} expectedVersion - Version read before the deletion.
   * @returns {Promise<void>} Completion after deletion.
   * @throws {NotFoundError} When the template does not exist.
   * @throws {VersionMismatchError} When it changed since it was read.
   */
  public async execute(id: string, expectedVersion: number): Promise<void> {
    const current: MailTemplate | null = findTemplate(await this.templates.list(), id);
    if (current === null) {
      throw new NotFoundError('Template not found.');
    }
    if (current.version !== expectedVersion) {
      throw new VersionMismatchError('The template was modified in the meantime; reload it.');
    }
    if (current.version > 0) {
      await this.templates.delete(id, expectedVersion);
    }
  }
  // #endregion
}

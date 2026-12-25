import type { ContactFormTexts } from '@internal/contact-web-feature/lib/ui/forms/contact-form/models/contact-form-texts.interface';

/**
 * Interface ContactTexts
 * @interface ContactTexts
 *
 * @description
 * Texts that the owner gave to the contact section and to its form (D61); a `null` one leaves the text of the site.
 * They are content, as the links: the shell reads them from the snapshot and passes them.
 */
export interface ContactTexts extends ContactFormTexts {
  // #region Properties
  /** Title of the section. */
  readonly title: string | null;

  /** Text under the title. */
  readonly intro: string | null;

  /** Title of the confirmation that replaces the form. */
  readonly sentTitle: string | null;
  // #endregion
}

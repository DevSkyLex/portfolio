import type { ContactFormDraft } from '@internal/contact-web-feature/lib/ui/forms/contact-form/models/contact-form-values.model';

/**
 * Constant EMPTY_CONTACT_FORM
 *
 * @description
 * Blank contact form, without a chosen subject.
 *
 * @type {ContactFormDraft}
 */
export const EMPTY_CONTACT_FORM: ContactFormDraft = {
  name: '',
  email: '',
  subject: null,
  message: '',
  website: '',
};

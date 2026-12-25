import type { MailTemplateFormValues } from '@internal/contact-web-feature-admin/lib/ui/forms/mail-template-form/models/mail-template-form-values.model';

/**
 * Constant NEW_MAIL_TEMPLATE
 *
 * @description
 * Start of a new reply template: a greeting and an ending in both languages, so that the variables show how
 * they are written and the preview has something to show. It is content, so neither text follows the language
 * of the administration.
 *
 * @type {MailTemplateFormValues}
 */
export const NEW_MAIL_TEMPLATE: MailTemplateFormValues = {
  name: '',
  enabled: true,
  subject: { fr: 'Re: {{subject}}', en: 'Re: {{subject}}' },
  body: {
    fr: 'Bonjour {{name}},\n\nMerci pour votre message.\n\nBien à vous,',
    en: 'Hello {{name}},\n\nThank you for your message.\n\nBest regards,',
  },
};

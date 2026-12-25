import type {
  AdminMailTemplate,
  MailTemplateDraft,
  MailTemplateKind,
} from '@vfortin/contact-web-data-access';
import type { MailTemplateFormValues } from '@internal/contact-web-feature-admin/lib/ui/forms/mail-template-form/models/mail-template-form-values.model';

/**
 * Function toMailTemplateValues
 *
 * @description
 * Values of the form for a stored template. The notification has no English text: its fields hold an empty one,
 * that the form does not show.
 *
 * @param {AdminMailTemplate} template - Template as last read.
 *
 * @returns {MailTemplateFormValues} Values to edit.
 */
export function toMailTemplateValues(template: AdminMailTemplate): MailTemplateFormValues {
  return {
    name: template.name,
    enabled: template.enabled,
    subject: { fr: template.subject.fr, en: template.subject.en ?? '' },
    body: { fr: template.body.fr, en: template.body.en ?? '' },
  };
}

/**
 * Function toMailTemplateDraft
 *
 * @description
 * Text to store for the values of the form.
 *
 * @param {MailTemplateFormValues} values - Valid values.
 * @param {MailTemplateKind} kind - Kind of the mail, which tells whether it has an English text.
 *
 * @returns {MailTemplateDraft} Draft of the write.
 */
export function toMailTemplateDraft(
  values: MailTemplateFormValues,
  kind: MailTemplateKind,
): MailTemplateDraft {
  const translated: boolean = kind !== 'notification';
  return {
    name: values.name.trim(),
    enabled: values.enabled,
    subject: { fr: values.subject.fr.trim(), en: translated ? values.subject.en.trim() : null },
    body: { fr: values.body.fr.trim(), en: translated ? values.body.en.trim() : null },
  };
}

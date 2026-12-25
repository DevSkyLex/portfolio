import type {
  MailPreview,
  MailPreviewRequest,
  MailSettingsDto,
  MailTemplateDto,
  MailTemplateRequest,
} from '@vfortin/contact-contracts';
import type { AdminMailSettings } from '@internal/contact-web-data-access/lib/models/admin-mail/admin-mail-settings.interface';
import type { AdminMailTemplate } from '@internal/contact-web-data-access/lib/models/admin-mail/admin-mail-template.interface';
import type { MailSample } from '@internal/contact-web-data-access/lib/models/admin-mail/mail-sample.interface';
import type { MailTemplateDraft } from '@internal/contact-web-data-access/lib/models/admin-mail/mail-template-draft.interface';
import type { RenderedMail } from '@internal/contact-web-data-access/lib/models/admin-mail/rendered-mail.interface';

/**
 * Function toAdminMailTemplate
 *
 * @description
 * Copies the supported fields of a template.
 *
 * @param {MailTemplateDto} dto - Template of the API.
 *
 * @returns {AdminMailTemplate} Presentation record.
 */
export function toAdminMailTemplate(dto: MailTemplateDto): AdminMailTemplate {
  return {
    id: dto.id,
    kind: dto.kind,
    name: dto.name,
    enabled: dto.enabled,
    subject: { fr: dto.subject.fr, en: dto.subject.en },
    body: { fr: dto.body.fr, en: dto.body.en },
    builtIn: dto.builtIn,
    variables: [...dto.variables],
    updatedAt: dto.updatedAt,
    version: dto.version,
  };
}

/**
 * Function toMailTemplateRequest
 *
 * @description
 * Keeps the editable fields of a template form.
 *
 * @param {MailTemplateDraft} draft - Form value.
 *
 * @returns {MailTemplateRequest} Request of the API.
 */
export function toMailTemplateRequest(draft: MailTemplateDraft): MailTemplateRequest {
  return {
    name: draft.name,
    enabled: draft.enabled,
    subject: { fr: draft.subject.fr, en: draft.subject.en },
    body: { fr: draft.body.fr, en: draft.body.en },
  };
}

/**
 * Function toAdminMailSettings
 *
 * @description
 * Copies the active transport and the addresses.
 *
 * @param {MailSettingsDto} dto - Settings of the API.
 *
 * @returns {AdminMailSettings} Presentation record.
 */
export function toAdminMailSettings(dto: MailSettingsDto): AdminMailSettings {
  return {
    transport: dto.transport,
    from: dto.from,
    replyTo: dto.replyTo,
    notifyTo: dto.notifyTo,
    acknowledgement: dto.acknowledgement,
  };
}

/**
 * Function toMailPreviewRequest
 *
 * @description
 * Keeps the fields that the preview and the test accept.
 *
 * @param {MailSample} sample - Text being edited.
 *
 * @returns {MailPreviewRequest} Request of the API.
 */
export function toMailPreviewRequest(sample: MailSample): MailPreviewRequest {
  return {
    kind: sample.kind,
    locale: sample.locale,
    subject: sample.subject,
    body: sample.body,
  };
}

/**
 * Function toRenderedMail
 *
 * @description
 * Copies a rendering.
 *
 * @param {MailPreview} dto - Rendering of the API.
 *
 * @returns {RenderedMail} Presentation record.
 */
export function toRenderedMail(dto: MailPreview): RenderedMail {
  return { subject: dto.subject, html: dto.html, text: dto.text };
}

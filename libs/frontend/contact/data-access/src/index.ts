/**
 * Export contact form model
 *
 * @description
 * Request values, subject category, and browser-side limits kept aligned with the shared contract.
 */
export { CONTACT_FORM_LIMITS } from '@internal/contact-web-data-access/lib/constants/contact-form-limits.constants';
export type { ContactRequest } from '@internal/contact-web-data-access/lib/models/contact-request/contact-request.interface';
export type { ContactSubject } from '@internal/contact-web-data-access/lib/models/contact-request/contact-subject.type';

/**
 * Export contact API client
 *
 * @description
 * API client and adapter that converts form values to the shared contact request contract.
 */
export { toContactMessageRequest } from '@internal/contact-web-data-access/lib/adapters/contact-message-request/contact-message-request.adapter';
export { ContactApiService } from '@internal/contact-web-data-access/lib/services/contact-api/contact-api.service';

/**
 * Export ContactFormStore
 *
 * @description
 * Component-scoped state for contact submission and server field errors.
 */
export {
  ContactFormStore,
  type ContactFormStoreType,
} from '@internal/contact-web-data-access/lib/state/contact-form/contact-form.store';

/**
 * Export contact store error types
 *
 * @description
 * Normalized error shapes used by contact stores to present API failures.
 */
export type { ServerFieldError, StoreError } from '@vfortin/web-http';

/**
 * Export admin inbox API and store
 *
 * @description
 * Protected inbox operations, state, pagination size, and message models for the admin feature.
 */
export { INBOX_PAGE_SIZE } from '@internal/contact-web-data-access/lib/constants/admin-messages.constants';
export type { AdminMessage } from '@internal/contact-web-data-access/lib/models/admin-message/admin-message.type';
export type { AdminMessageStatus } from '@internal/contact-web-data-access/lib/models/admin-message/admin-message-status.type';
export { AdminMessagesApiService } from '@internal/contact-web-data-access/lib/services/admin-messages/admin-messages.service';
export {
  AdminInboxStore,
  type AdminInboxStoreType,
} from '@internal/contact-web-data-access/lib/state/admin-inbox/admin-inbox.store';

/**
 * Export admin replies
 *
 * @description
 * Replies to the open message, their delivery state and the values of the template variables.
 */
export type { AcceptedReply } from '@internal/contact-web-data-access/lib/models/admin-reply/accepted-reply.interface';
export type { AdminReply } from '@internal/contact-web-data-access/lib/models/admin-reply/admin-reply.interface';
export type { AdminReplyList } from '@internal/contact-web-data-access/lib/models/admin-reply/admin-reply-list.interface';
export type { ReplyDraft } from '@internal/contact-web-data-access/lib/models/admin-reply/reply-draft.interface';
export type { ReplyVariables } from '@internal/contact-web-data-access/lib/models/admin-reply/reply-variables.interface';
export { AdminRepliesApiService } from '@internal/contact-web-data-access/lib/services/admin-replies/admin-replies.service';
export {
  AdminRepliesStore,
  type AdminRepliesStoreType,
} from '@internal/contact-web-data-access/lib/state/admin-replies/admin-replies.store';
export {
  fillMailTemplate,
  toReplyDraft,
} from '@internal/contact-web-data-access/lib/utils/mail-template/mail-template.utils';

/**
 * Export admin mails
 *
 * @description
 * Settings, templates, preview and test of the outgoing mails, with the bounds of their texts.
 */
export { MAIL_TEXT_LIMITS } from '@internal/contact-web-data-access/lib/constants/admin-mail.constants';
export type { AdminMailSettings } from '@internal/contact-web-data-access/lib/models/admin-mail/admin-mail-settings.interface';
export type { AdminMailTemplate } from '@internal/contact-web-data-access/lib/models/admin-mail/admin-mail-template.interface';
export type { MailSample } from '@internal/contact-web-data-access/lib/models/admin-mail/mail-sample.interface';
export type { MailTemplateDraft } from '@internal/contact-web-data-access/lib/models/admin-mail/mail-template-draft.interface';
export type { MailTemplateKind } from '@internal/contact-web-data-access/lib/models/admin-mail/mail-template-kind.type';
export type { MailText } from '@internal/contact-web-data-access/lib/models/admin-mail/mail-text.interface';
export type { RenderedMail } from '@internal/contact-web-data-access/lib/models/admin-mail/rendered-mail.interface';
export { AdminMailApiService } from '@internal/contact-web-data-access/lib/services/admin-mail/admin-mail.service';
export {
  AdminMailStore,
  type AdminMailStoreType,
} from '@internal/contact-web-data-access/lib/state/admin-mail/admin-mail.store';
export {
  AdminMailPreviewStore,
  type AdminMailPreviewStoreType,
} from '@internal/contact-web-data-access/lib/state/admin-mail-preview/admin-mail-preview.store';

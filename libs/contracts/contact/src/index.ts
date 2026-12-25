/**
 * Public contact request exports
 *
 * @description
 * Exposes the public contact submission schemas, validation bounds, error codes and inferred DTO types.
 */
export {
  CONTACT_ERROR_CODES,
  CONTACT_LIMITS,
  CONTACT_SUBJECTS,
  ContactMessageAcceptedSchema,
  ContactMessageRequestSchema,
  ContactSubjectSchema,
  type ContactMessageAccepted,
  type ContactMessageRequest,
  type ContactSubjectDto,
  type FieldErrorDto,
} from '@internal/contact-contracts/lib/contact-message.contract';

/**
 * Public inbox exports
 *
 * @description
 * Exposes administrator message, status and pagination schemas with their inferred response types.
 */
export {
  ContactMessageDtoSchema,
  ContactMessageListQuerySchema,
  ContactMessageListSchema,
  ContactMessageStatusSchema,
  type ContactMessageDto,
  type ContactMessageList,
  type ContactMessageListQuery,
  type ContactMessageStatusDto,
} from '@internal/contact-contracts/lib/admin-message.contract';

/**
 * Export admin replies
 *
 * @description
 * Replies to a message, their delivery state and the problem codes of the outgoing mails.
 */
export {
  CONTACT_MAIL_ERROR_CODES,
  CONTACT_REPLY_LIMITS,
  ContactReplyAcceptedSchema,
  ContactReplyDtoSchema,
  ContactReplyFailureSchema,
  ContactReplyListSchema,
  ContactReplyRequestSchema,
  ContactReplyStatusSchema,
  type ContactReplyAccepted,
  type ContactReplyDto,
  type ContactReplyFailureDto,
  type ContactReplyList,
  type ContactReplyRequest,
  type ContactReplyStatusDto,
} from '@internal/contact-contracts/lib/admin-reply.contract';

/**
 * Export admin mails
 *
 * @description
 * Templates, settings, preview and test of the outgoing mails.
 */
export {
  MAIL_TEMPLATE_LIMITS,
  MailPreviewRequestSchema,
  MailPreviewSchema,
  MailSettingsDtoSchema,
  MailTemplateDtoSchema,
  MailTemplateKindSchema,
  MailTemplateListSchema,
  MailTemplateRequestSchema,
  type MailPreview,
  type MailPreviewRequest,
  type MailSettingsDto,
  type MailTemplateDto,
  type MailTemplateKindDto,
  type MailTemplateList,
  type MailTemplateRequest,
} from '@internal/contact-contracts/lib/admin-mail.contract';

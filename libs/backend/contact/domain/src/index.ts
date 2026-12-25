/**
 * Export domain errors
 *
 * @description
 * Public contact-domain failures and value validation errors.
 */
export {
  DomainError,
  InvalidMailError,
  InvalidValueError,
} from '@internal/contact-domain/lib/errors/domain-error';

/**
 * Export contact messages
 *
 * @description
 * Contact message model, immutable status transitions, accepted subject values and field limits.
 */
export {
  BODY_MAX_LENGTH,
  BODY_MIN_LENGTH,
  COMPANY_MAX_LENGTH,
  CONTACT_SUBJECTS,
  ContactMessage,
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  RETENTION_YEARS,
  type ContactLocale,
  type ContactMessageProps,
  type ContactMessageStatus,
  type ContactSubject,
  type ReceiveContactMessage,
} from '@internal/contact-domain/lib/message/contact-message';

/**
 * Export notification jobs
 *
 * @description
 * Notification outbox model, retry delay and persisted delivery state.
 */
export {
  MAX_ATTEMPTS,
  NotificationJob,
  retryDelay,
  type DeliveryFailure,
  type EnqueueMail,
  type NotificationJobKind,
  type NotificationJobProps,
  type NotificationJobStatus,
} from '@internal/contact-domain/lib/notification/notification-job';

/**
 * Export mail content
 *
 * @description
 * Complete mail stored by an outbox job, and the rules shared by every text that reaches a mail header.
 */
export type { MailContent, MailParty } from '@internal/contact-domain/lib/mail/mail-content';
export { isMailAddress, singleLine } from '@internal/contact-domain/lib/mail/mail-text';

/**
 * Export contact replies
 *
 * @description
 * Reply of the owner to a message and its limits, shared with the templates.
 */
export {
  ContactReply,
  REPLY_BODY_MAX_LENGTH,
  REPLY_SUBJECT_MAX_LENGTH,
  type ContactReplyProps,
} from '@internal/contact-domain/lib/reply/contact-reply';

/**
 * Export mail templates
 *
 * @description
 * Editable texts of the mails, their kinds and the variables each kind accepts.
 */
export {
  MAIL_TEMPLATE_VARIABLES,
  MailTemplate,
  TEMPLATE_NAME_MAX_LENGTH,
  TEMPLATE_VARIABLE,
  checkVariables,
  type LocalizedMailText,
  type MailTemplateKind,
  type MailTemplateProps,
  type MailTemplateText,
} from '@internal/contact-domain/lib/template/mail-template';

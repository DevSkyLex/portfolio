/**
 * Export application errors
 *
 * @description
 * Stable application failures exposed to HTTP adapters for problem mapping.
 */
export {
  ApplicationError,
  MailDeliveryError,
  NotFoundError,
  RateLimitedError,
  VersionMismatchError,
} from '@internal/contact-application/lib/errors/application-error';

/**
 * Export contact application ports
 *
 * @description
 * Persistence, mail, rate-limit, time and identifier interfaces required by contact use cases.
 */
export type {
  ClaimedNotification,
  Clock,
  ContactMessageRepository,
  ContactReplyRepository,
  ContactRepositories,
  ContactUnitOfWork,
  IdGenerator,
  MailReceipt,
  MailSender,
  MailTemplateRepository,
  MessagePage,
  MessageQuery,
  NotificationJobRepository,
  OutgoingMail,
  RateLimit,
  RateLimiter,
  StoredReply,
} from '@internal/contact-application/lib/ports/contact/contact.ports';

/**
 * Export notification delivery use case
 *
 * @description
 * Outbox worker, delivery settings and report contract.
 */
export {
  DELIVERY_BATCH,
  DELIVERY_LEASE_MS,
  DELIVERY_START_WINDOW_MS,
  DeliverPendingNotifications,
  type DeliveryReport,
} from '@internal/contact-application/lib/use-cases/deliver-pending-notifications/deliver-pending-notifications.use-case';

/**
 * Export PurgeExpiredMessages
 *
 * @description
 * Use case that removes expired messages and completed rate-limit windows.
 */
export { PurgeExpiredMessages } from '@internal/contact-application/lib/use-cases/purge-expired-messages/purge-expired-messages.use-case';

/**
 * Export contact submission use case
 *
 * @description
 * Rate-limited message acceptance command and use-case entry point.
 */
export {
  ACKNOWLEDGEMENT_ADDRESS_LIMIT,
  ACKNOWLEDGEMENT_DAILY_LIMIT,
  SUBMIT_RATE_LIMIT,
  SubmitContactMessage,
  type SubmitContactMessageCommand,
} from '@internal/contact-application/lib/use-cases/submit-contact-message/submit-contact-message.use-case';

/**
 * Export ArchiveContactMessage
 *
 * @description
 * Version-checked inbox archive operation.
 */
export { ArchiveContactMessage } from '@internal/contact-application/lib/use-cases/archive-contact-message/archive-contact-message.use-case';

/**
 * Export DeleteContactMessage
 *
 * @description
 * Administrator message erasure operation.
 */
export { DeleteContactMessage } from '@internal/contact-application/lib/use-cases/delete-contact-message/delete-contact-message.use-case';

/**
 * Export ListContactMessages
 *
 * @description
 * Bounded administrator inbox page query and maximum page-size constant.
 */
export {
  ListContactMessages,
  MAX_PAGE_SIZE,
} from '@internal/contact-application/lib/use-cases/list-contact-messages/list-contact-messages.use-case';

/**
 * Export MarkContactMessageRead
 *
 * @description
 * Version-checked inbox read operation.
 */
export { MarkContactMessageRead } from '@internal/contact-application/lib/use-cases/mark-contact-message-read/mark-contact-message-read.use-case';

/**
 * Export mail settings
 *
 * @description
 * Transport and addresses given by the composition, and the name of the owner.
 */
export {
  SITE_NAME,
  type MailSettings,
  type MailTransport,
} from '@internal/contact-application/lib/mail/mail-settings';

/**
 * Export mail rendering
 *
 * @description
 * Mail of a reply, text being edited, rendered mail and the values of the variables.
 */
export {
  composeReply,
  type MailPreviewRequest,
  type ReplyValues,
} from '@internal/contact-application/lib/mail/mail-composer';
export type {
  MailValues,
  RenderedMail,
} from '@internal/contact-application/lib/mail/mail-renderer';

/**
 * Export built-in templates
 *
 * @description
 * Texts shipped with the service and the test that recognizes them.
 */
export {
  ACKNOWLEDGEMENT_TEMPLATE_ID,
  BUILT_IN_TEMPLATES,
  isBuiltInTemplate,
  NOTIFICATION_TEMPLATE_ID,
} from '@internal/contact-application/lib/mail/built-in-templates';

/**
 * Export reply use case
 *
 * @description
 * Queues a reply of the owner, with its hourly limit.
 */
export {
  REPLY_RATE_LIMIT,
  ReplyToContactMessage,
  type ReplyToContactMessageCommand,
} from '@internal/contact-application/lib/use-cases/reply-to-contact-message/reply-to-contact-message.use-case';

/**
 * Export ListContactReplies
 *
 * @description
 * Replies of a message and the values of the template variables.
 */
export { ListContactReplies } from '@internal/contact-application/lib/use-cases/list-contact-replies/list-contact-replies.use-case';

/**
 * Export RetryContactReply
 *
 * @description
 * Second delivery of a failed reply.
 */
export { RetryContactReply } from '@internal/contact-application/lib/use-cases/retry-contact-reply/retry-contact-reply.use-case';

/**
 * Export ListMailTemplates
 *
 * @description
 * Built-in and stored templates.
 */
export { ListMailTemplates } from '@internal/contact-application/lib/use-cases/list-mail-templates/list-mail-templates.use-case';

/**
 * Export CreateMailTemplate
 *
 * @description
 * New reply template.
 */
export { CreateMailTemplate } from '@internal/contact-application/lib/use-cases/create-mail-template/create-mail-template.use-case';

/**
 * Export ReviseMailTemplate
 *
 * @description
 * Version-checked change of a template.
 */
export { ReviseMailTemplate } from '@internal/contact-application/lib/use-cases/revise-mail-template/revise-mail-template.use-case';

/**
 * Export DeleteMailTemplate
 *
 * @description
 * Removal of a template, or return to its built-in text.
 */
export { DeleteMailTemplate } from '@internal/contact-application/lib/use-cases/delete-mail-template/delete-mail-template.use-case';

/**
 * Export GetMailSettings
 *
 * @description
 * Active transport and addresses.
 */
export { GetMailSettings } from '@internal/contact-application/lib/use-cases/get-mail-settings/get-mail-settings.use-case';

/**
 * Export PreviewMail
 *
 * @description
 * Rendering of a text being edited.
 */
export { PreviewMail } from '@internal/contact-application/lib/use-cases/preview-mail/preview-mail.use-case';

/**
 * Export test mail use case
 *
 * @description
 * Immediate send of a preview to the owner, with its hourly limit.
 */
export {
  SendTestMail,
  TEST_MAIL_RATE_LIMIT,
} from '@internal/contact-application/lib/use-cases/send-test-mail/send-test-mail.use-case';

import { z } from 'zod/mini';
import { ContactMessageDtoSchema } from '@internal/contact-contracts/lib/admin-message.contract';

/**
 * Constant CONTACT_REPLY_LIMITS
 * @readonly
 *
 * @description
 * Bounds of a reply, in characters.
 */
export const CONTACT_REPLY_LIMITS = { subject: 200, body: 5000 } as const;

/**
 * Constant ContactReplyRequestSchema
 *
 * @description
 * Reply to a message, sent with `If-Match` on the version of the message. It names no recipient: the service
 * writes to the stored address. The body is plain text, and braces in it are not variables.
 */
export const ContactReplyRequestSchema = z.object({
  subject: z.string().check(z.trim(), z.minLength(1), z.maxLength(CONTACT_REPLY_LIMITS.subject)),
  body: z.string().check(z.trim(), z.minLength(1), z.maxLength(CONTACT_REPLY_LIMITS.body)),
});

/**
 * Type ContactReplyRequest
 * @type ContactReplyRequest
 *
 * @description
 * Payload of `POST /contact/admin/messages/:id/replies`.
 */
export type ContactReplyRequest = z.infer<typeof ContactReplyRequestSchema>;

/**
 * Constant ContactReplyStatusSchema
 *
 * @description
 * State of the delivery: waiting for the worker or for another attempt, accepted by the transport, or failed
 * until the owner sends it again.
 */
export const ContactReplyStatusSchema = z.enum(['queued', 'sent', 'failed']);

/**
 * Type ContactReplyStatusDto
 * @type ContactReplyStatusDto
 *
 * @description
 * Delivery state of a reply.
 */
export type ContactReplyStatusDto = z.infer<typeof ContactReplyStatusSchema>;

/**
 * Constant ContactReplyFailureSchema
 *
 * @description
 * Last failure. `uncertain` means that an earlier attempt may have been delivered: sending again can repeat it.
 */
export const ContactReplyFailureSchema = z.enum(['unreachable', 'rejected', 'quota', 'uncertain']);

/**
 * Type ContactReplyFailureDto
 * @type ContactReplyFailureDto
 *
 * @description
 * Reason of the last failed attempt.
 */
export type ContactReplyFailureDto = z.infer<typeof ContactReplyFailureSchema>;

/**
 * Constant ContactReplyDtoSchema
 *
 * @description
 * Reply shown under its message; `failure` can be set on a queued reply that is waiting for another attempt.
 */
export const ContactReplyDtoSchema = z.object({
  id: z.string(),
  subject: z.string(),
  body: z.string(),
  createdAt: z.string(),
  status: ContactReplyStatusSchema,
  sentAt: z.nullable(z.string()),
  failure: z.nullable(ContactReplyFailureSchema),
});

/**
 * Type ContactReplyDto
 * @type ContactReplyDto
 *
 * @description
 * Reply returned by the administration.
 */
export type ContactReplyDto = z.infer<typeof ContactReplyDtoSchema>;

/**
 * Constant ContactReplyListSchema
 *
 * @description
 * Replies of a message, oldest first, with the values that fill a reply template for it, in its language.
 */
export const ContactReplyListSchema = z.object({
  member: z.array(ContactReplyDtoSchema),
  totalItems: z.int(),
  variables: z.object({
    name: z.string(),
    company: z.string(),
    subject: z.string(),
    date: z.string(),
  }),
});

/**
 * Type ContactReplyList
 * @type ContactReplyList
 *
 * @description
 * Response of `GET /contact/admin/messages/:id/replies`.
 */
export type ContactReplyList = z.infer<typeof ContactReplyListSchema>;

/**
 * Constant ContactReplyAcceptedSchema
 *
 * @description
 * Queued reply and the answered message, whose version has changed.
 */
export const ContactReplyAcceptedSchema = z.object({
  reply: ContactReplyDtoSchema,
  message: ContactMessageDtoSchema,
});

/**
 * Type ContactReplyAccepted
 * @type ContactReplyAccepted
 *
 * @description
 * Response of `POST /contact/admin/messages/:id/replies`.
 */
export type ContactReplyAccepted = z.infer<typeof ContactReplyAcceptedSchema>;

/**
 * Constant CONTACT_MAIL_ERROR_CODES
 * @readonly
 *
 * @description
 * Problem codes of the replies, the templates and the test mail.
 */
export const CONTACT_MAIL_ERROR_CODES = {
  versionMismatch: 'contact.version-mismatch',
  notFound: 'contact.not-found',
  rateLimited: 'contact.rate-limited',
  invalidMail: 'contact.invalid-mail',
  unknownVariable: 'contact.unknown-variable',
  notFailed: 'contact.not-failed',
  mailNotSent: 'contact.mail-not-sent',
} as const;

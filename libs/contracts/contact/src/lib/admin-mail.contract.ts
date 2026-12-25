import { z } from 'zod/mini';

/**
 * Constant MAIL_TEMPLATE_LIMITS
 * @readonly
 *
 * @description
 * Bounds of the fields of a template, in characters.
 */
export const MAIL_TEMPLATE_LIMITS = { name: 80, subject: 200, body: 5000 } as const;

/**
 * Constant MailTemplateKindSchema
 *
 * @description
 * Use of a template: mail to the owner, automatic acknowledgement, or starting text of a reply.
 */
export const MailTemplateKindSchema = z.enum(['notification', 'acknowledgement', 'reply']);

/**
 * Type MailTemplateKindDto
 * @type MailTemplateKindDto
 *
 * @description
 * Use of a template.
 */
export type MailTemplateKindDto = z.infer<typeof MailTemplateKindSchema>;

/**
 * Constant SubjectLine
 *
 * @description
 * Subject with variables.
 */
const SubjectLine = z
  .string()
  .check(z.trim(), z.minLength(1), z.maxLength(MAIL_TEMPLATE_LIMITS.subject));

/**
 * Constant BodyText
 *
 * @description
 * Plain text with variables; a blank line starts a paragraph.
 */
const BodyText = z.string().check(z.trim(), z.minLength(1), z.maxLength(MAIL_TEMPLATE_LIMITS.body));

/**
 * Constant MailTemplateRequestSchema
 *
 * @description
 * Editable fields of a template. `en` is `null` for the notification, and required for the other kinds (422
 * `contact.invalid-mail`); a variable the kind does not have is refused (422 `contact.unknown-variable`).
 */
export const MailTemplateRequestSchema = z.object({
  name: z.string().check(z.trim(), z.minLength(1), z.maxLength(MAIL_TEMPLATE_LIMITS.name)),
  enabled: z.boolean(),
  subject: z.object({ fr: SubjectLine, en: z.nullable(SubjectLine) }),
  body: z.object({ fr: BodyText, en: z.nullable(BodyText) }),
});

/**
 * Type MailTemplateRequest
 * @type MailTemplateRequest
 *
 * @description
 * Payload of `POST /contact/admin/mail/templates` (always a reply template) and `PUT …/templates/:id`.
 */
export type MailTemplateRequest = z.infer<typeof MailTemplateRequestSchema>;

/**
 * Constant MailTemplateDtoSchema
 *
 * @description
 * Template with its variables. `builtIn` means that deleting it brings the shipped text back; `version` is 0
 * while that text is unchanged, and is the value of `If-Match` in every case.
 */
export const MailTemplateDtoSchema = z.extend(MailTemplateRequestSchema, {
  id: z.string(),
  kind: MailTemplateKindSchema,
  builtIn: z.boolean(),
  variables: z.array(z.string()),
  updatedAt: z.nullable(z.string()),
  version: z.int().check(z.nonnegative()),
});

/**
 * Type MailTemplateDto
 * @type MailTemplateDto
 *
 * @description
 * Template returned by the administration.
 */
export type MailTemplateDto = z.infer<typeof MailTemplateDtoSchema>;

/**
 * Constant MailTemplateListSchema
 *
 * @description
 * Every template: notification, acknowledgement, then the replies in order.
 */
export const MailTemplateListSchema = z.object({
  member: z.array(MailTemplateDtoSchema),
  totalItems: z.int(),
});

/**
 * Type MailTemplateList
 * @type MailTemplateList
 *
 * @description
 * Response of `GET /contact/admin/mail/templates`.
 */
export type MailTemplateList = z.infer<typeof MailTemplateListSchema>;

/**
 * Constant MailSettingsDtoSchema
 *
 * @description
 * Active transport and addresses, set by the deployment; a credential is never returned. `acknowledgement`
 * is the state of its template.
 */
export const MailSettingsDtoSchema = z.object({
  transport: z.enum(['smtp', 'resend']),
  from: z.string(),
  replyTo: z.string(),
  notifyTo: z.string(),
  acknowledgement: z.boolean(),
});

/**
 * Type MailSettingsDto
 * @type MailSettingsDto
 *
 * @description
 * Response of `GET /contact/admin/mail/settings`.
 */
export type MailSettingsDto = z.infer<typeof MailSettingsDtoSchema>;

/**
 * Constant MailPreviewRequestSchema
 *
 * @description
 * Text being edited, in one language, to preview or to send to the owner as a test.
 */
export const MailPreviewRequestSchema = z.object({
  kind: MailTemplateKindSchema,
  locale: z.enum(['fr', 'en']),
  subject: SubjectLine,
  body: BodyText,
});

/**
 * Type MailPreviewRequest
 * @type MailPreviewRequest
 *
 * @description
 * Payload of `POST /contact/admin/mail/preview` and `POST /contact/admin/mail/test`.
 */
export type MailPreviewRequest = z.infer<typeof MailPreviewRequestSchema>;

/**
 * Constant MailPreviewSchema
 *
 * @description
 * Mail rendered with the values of a fictional message. The HTML is a complete document without script nor
 * remote resource, to show in a sandboxed frame.
 */
export const MailPreviewSchema = z.object({
  subject: z.string(),
  html: z.string(),
  text: z.string(),
});

/**
 * Type MailPreview
 * @type MailPreview
 *
 * @description
 * Response of `POST /contact/admin/mail/preview`.
 */
export type MailPreview = z.infer<typeof MailPreviewSchema>;

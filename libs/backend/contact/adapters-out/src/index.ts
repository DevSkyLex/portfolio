/**
 * Export NodemailerMailSender
 *
 * @description
 * SMTP or development JSON mail adapter and its configuration type.
 */
export {
  NodemailerMailSender,
  type SmtpMailOptions,
} from '@internal/contact-adapters-out/lib/mail/nodemailer-mail/nodemailer-mail.sender';

/**
 * Export contact database access
 *
 * @description
 * Contact database handle types and functions for opening and migrating the schema.
 */
export {
  migrateContactDatabase,
  openContactDatabase,
  type ContactDatabase,
  type ContactDatabaseHandle,
} from '@internal/contact-adapters-out/lib/persistence/database/contact-database';

/**
 * Export contact persistence adapters
 *
 * @description
 * Drizzle repositories, transaction boundary and Postgres rate limiter implementations.
 */
export {
  DrizzleContactMessageRepository,
  DrizzleContactReplyRepository,
  DrizzleContactUnitOfWork,
  DrizzleMailTemplateRepository,
  DrizzleNotificationJobRepository,
  PostgresRateLimiter,
} from '@internal/contact-adapters-out/lib/persistence/repositories/contact/drizzle-contact.repositories';

/**
 * Export system adapters
 *
 * @description
 * System clock and cryptographic UUID generator implementations.
 */
export {
  RandomIdGenerator,
  SystemClock,
} from '@internal/contact-adapters-out/lib/system/system.adapters';

/** Development fixtures: the inbox of the local stack (D55). */
export {
  CONTACT_MESSAGE_FIXTURES,
  loadContactFixtures,
} from '@internal/contact-adapters-out/lib/fixtures/contact.fixtures';

/**
 * Export Resend sender
 *
 * @description
 * Mail transport over the HTTP API of Resend.
 */
export {
  ResendMailSender,
  type ResendMailOptions,
} from '@internal/contact-adapters-out/lib/mail/resend-mail/resend-mail.sender';

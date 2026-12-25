import { ConfigError, loadConfig } from '@vfortin/backend-config';
import type { ContactMailOptions } from '@vfortin/contact-composition';
import { z } from 'zod';

/**
 * Function optional
 *
 * @description
 * Treats an empty Compose-substituted environment value as absent before applying the optional schema.
 *
 * @template T - Zod schema type retained by the optional wrapper.
 * @param {T} schema - Schema used to validate a present non-empty value.
 * @returns {z.ZodPreprocess<z.ZodOptional<T>, unknown>} Schema accepting the original value or an absent value.
 */
const optional = <T extends z.ZodType>(schema: T): z.ZodPreprocess<z.ZodOptional<T>, unknown> =>
  z.preprocess((value: unknown): unknown => (value === '' ? undefined : value), schema.optional());

/**
 * Constant ContactServiceConfigSchema
 *
 * @description
 * Validates contact service environment values, including database, mail delivery, rate-limit key and trusted auth settings.
 */
const ContactServiceConfigSchema = z.object({
  CONTACT_PORT: z.coerce.number().int().positive().default(3102),
  /** `postgres://…` in production; `pglite:<directory>` or `pglite:memory` without Docker. */
  CONTACT_DATABASE_URL: z.string().min(1),
  /** Drizzle migrations directory; defaults to the one copied next to the bundle. */
  CONTACT_MIGRATIONS_DIR: z.string().min(1).optional(),
  /** How the mails leave: SMTP by default, or the HTTP API of Resend (D63). */
  CONTACT_MAIL_TRANSPORT: optional(z.enum(['smtp', 'resend'])),
  /** `smtp://…` or `smtps://…`; `json:` logs without sending (development). Required by `smtp`. */
  CONTACT_SMTP_URL: optional(z.string().min(1)),
  /** Key limited to sending from the domain. Required by `resend`. */
  CONTACT_RESEND_API_KEY: optional(z.string().min(1)),
  CONTACT_MAIL_FROM: z.string().min(3),
  CONTACT_NOTIFY_TO: z.email(),
  /** Mailbox that receives the answers to the replies; defaults to `CONTACT_NOTIFY_TO`. */
  CONTACT_REPLY_TO: optional(z.email()),
  /** Public origin of the site, shown at the bottom of the mails. */
  CONTACT_SITE_ORIGIN: optional(z.string().regex(/^https?:\/\/[^/\s]+\/?$/)),
  /** Secret for the origin fingerprint (rate limit): at least 32 characters. */
  CONTACT_CLIENT_KEY_SECRET: z.string().min(32),
  /** Proxies whose `X-Forwarded-For` header is trusted (Nginx), in Express `trust proxy` format. */
  CONTACT_TRUST_PROXY: z.string().default('loopback, uniquelocal'),
  /** Issuer of the admin tokens and JWKS of the identity service (internal network). */
  AUTH_ISSUER: z.url(),
  AUTH_JWKS_URL: z.url(),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
});

/**
 * Type ContactServiceConfig
 * @type ContactServiceConfig
 *
 * @description
 * Runtime-validated settings consumed by contact service composition and startup.
 */
export type ContactServiceConfig = z.infer<typeof ContactServiceConfigSchema>;

/**
 * Function mailOptions
 *
 * @description
 * Gives the addresses with the credential of the chosen transport.
 *
 * @param {ContactServiceConfig} config - Validated contact service settings.
 * @returns {ContactMailOptions} Settings of the outgoing mails.
 * @throws {ConfigError} When the credential of the transport is absent.
 */
export function mailOptions(config: ContactServiceConfig): ContactMailOptions {
  const addresses: Pick<ContactMailOptions, 'from' | 'replyTo' | 'notifyTo' | 'siteUrl'> = {
    from: config.CONTACT_MAIL_FROM,
    replyTo: config.CONTACT_REPLY_TO ?? config.CONTACT_NOTIFY_TO,
    notifyTo: config.CONTACT_NOTIFY_TO,
    siteUrl: (config.CONTACT_SITE_ORIGIN ?? 'https://valentin-fortin.pro').replace(/\/$/, ''),
  };
  if (config.CONTACT_MAIL_TRANSPORT === 'resend') {
    if (!config.CONTACT_RESEND_API_KEY) {
      throw new ConfigError(['CONTACT_RESEND_API_KEY: required when the transport is resend']);
    }
    return { ...addresses, transport: 'resend', resendApiKey: config.CONTACT_RESEND_API_KEY };
  }
  if (!config.CONTACT_SMTP_URL) {
    throw new ConfigError(['CONTACT_SMTP_URL: required when the transport is smtp']);
  }
  return { ...addresses, transport: 'smtp', smtpUrl: config.CONTACT_SMTP_URL };
}

/**
 * Function loadContactServiceConfig
 *
 * @description
 * Loads and validates contact service settings through the shared configuration loader.
 *
 * @param {Record<string, string | undefined>} env - Environment to read, the one of the process by default.
 * @returns {ContactServiceConfig} Validated contact service settings.
 * @throws {ConfigError} When a setting is invalid or missing.
 */
export function loadContactServiceConfig(
  env: Record<string, string | undefined> = process.env,
): ContactServiceConfig {
  return loadConfig<typeof ContactServiceConfigSchema>(ContactServiceConfigSchema, env);
}

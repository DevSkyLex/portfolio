import { ConfigError } from '@vfortin/backend-config';
import {
  type ContactServiceConfig,
  loadContactServiceConfig,
  mailOptions,
} from '@internal/contact-service/config';

/**
 * Constant base
 *
 * @description
 * Supplies the minimal valid settings of the default transport.
 */
const base: Readonly<Record<string, string>> = {
  CONTACT_DATABASE_URL: 'pglite:memory',
  CONTACT_SMTP_URL: 'json:',
  CONTACT_MAIL_FROM: 'Portfolio <noreply@exemple.fr>',
  CONTACT_NOTIFY_TO: 'moi@exemple.fr',
  CONTACT_CLIENT_KEY_SECRET: 'x'.repeat(32),
  AUTH_ISSUER: 'https://exemple.fr/api/auth',
  AUTH_JWKS_URL: 'http://identity:3103/api/auth/jwks.json',
};

describe('loadContactServiceConfig', (): void => {
  it('keeps SMTP, and the mailbox of the notifications for the answers, by default', (): void => {
    const config: ContactServiceConfig = loadContactServiceConfig({
      ...base,
      CONTACT_MAIL_TRANSPORT: '',
      CONTACT_RESEND_API_KEY: '',
      CONTACT_REPLY_TO: '',
      CONTACT_SITE_ORIGIN: '',
    });
    expect(config.CONTACT_PORT).toBe(3102);
    expect(mailOptions(config)).toEqual({
      transport: 'smtp',
      smtpUrl: 'json:',
      from: 'Portfolio <noreply@exemple.fr>',
      replyTo: 'moi@exemple.fr',
      notifyTo: 'moi@exemple.fr',
      siteUrl: 'https://valentin-fortin.pro',
    });
  });

  it('uses Resend without an SMTP server', (): void => {
    const config: ContactServiceConfig = loadContactServiceConfig({
      ...base,
      CONTACT_SMTP_URL: '',
      CONTACT_MAIL_TRANSPORT: 'resend',
      CONTACT_RESEND_API_KEY: 'test-key',
      CONTACT_REPLY_TO: 'reponses@exemple.fr',
      CONTACT_SITE_ORIGIN: 'https://exemple.fr/',
    });
    expect(mailOptions(config)).toEqual({
      transport: 'resend',
      resendApiKey: 'test-key',
      from: 'Portfolio <noreply@exemple.fr>',
      replyTo: 'reponses@exemple.fr',
      notifyTo: 'moi@exemple.fr',
      siteUrl: 'https://exemple.fr',
    });
  });

  it.each([
    [{ CONTACT_SMTP_URL: '' }, /CONTACT_SMTP_URL: required/],
    [{ CONTACT_MAIL_TRANSPORT: 'resend' }, /CONTACT_RESEND_API_KEY: required/],
    [{ CONTACT_MAIL_TRANSPORT: 'pigeon' }, /CONTACT_MAIL_TRANSPORT/],
    [{ CONTACT_REPLY_TO: 'not an address' }, /CONTACT_REPLY_TO/],
    [{ CONTACT_SITE_ORIGIN: 'https://exemple.fr/en' }, /CONTACT_SITE_ORIGIN/],
  ])('refuses %o', (change, message): void => {
    const load: () => unknown = (): unknown =>
      mailOptions(loadContactServiceConfig({ ...base, ...change }));
    expect(load).toThrow(ConfigError);
    expect(load).toThrow(message);
  });
});

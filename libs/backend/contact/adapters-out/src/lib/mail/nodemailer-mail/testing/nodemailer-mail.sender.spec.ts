import type { OutgoingMail } from '@vfortin/contact-application';
import { MailDeliveryError } from '@vfortin/contact-application';
import type Mail from 'nodemailer/lib/mailer';
import type { Mock } from 'vitest';
import { NodemailerMailSender } from '@internal/contact-adapters-out/lib/mail/nodemailer-mail/nodemailer-mail.sender';

/**
 * Constant sendMail
 * @readonly
 *
 * @description
 * Mocked Nodemailer transport operation used to inspect outgoing message options.
 */
const sendMail: Mock<(options: Mail.Options) => Promise<Record<string, never>>> = vi
  .fn<(options: Mail.Options) => Promise<Record<string, never>>>()
  .mockResolvedValue({});

/**
 * Constant createTransport
 * @readonly
 *
 * @description
 * Mock transport factory that returns the shared `sendMail` spy.
 */
const createTransport: Mock<(options: unknown) => { sendMail: typeof sendMail }> = vi.fn<
  (options: unknown) => { sendMail: typeof sendMail }
>(() => ({
  sendMail,
}));
vi.mock(
  'nodemailer',
  (): { createTransport: (options: unknown) => { sendMail: typeof sendMail } } => ({
    createTransport: (options: unknown): { sendMail: typeof sendMail } => createTransport(options),
  }),
);

/**
 * Constant mail
 * @readonly
 *
 * @description
 * Notification fixture used to verify reply-to, subject and stable message identifier mapping.
 */
const mail: OutgoingMail = {
  key: 'j-1',
  to: { name: '', email: 'morgan@example.com' },
  replyTo: { name: 'Camille Martin', email: 'camille@exemple.fr' },
  subject: 'Objet',
  html: '<p>Texte</p>',
  text: 'Texte',
  headers: { 'Auto-Submitted': 'auto-generated' },
  thread: [],
};

describe('NodemailerMailSender', (): void => {
  beforeEach((): void => {
    vi.clearAllMocks();
  });

  it('sends with the reply-to of the mail and a stable Message-ID', async (): Promise<void> => {
    const sender: NodemailerMailSender = new NodemailerMailSender({
      url: 'smtp://localhost:1025',
      from: 'Portfolio <noreply@valentin-fortin.pro>',
    });
    await sender.send(mail);
    await sender.send(mail);
    expect(sendMail).toHaveBeenCalledTimes(2);
    expect(sendMail.mock.calls[0]?.[0]).toMatchObject({
      to: { name: '', address: 'morgan@example.com' },
      html: '<p>Texte</p>',
      headers: { 'Auto-Submitted': 'auto-generated' },
      replyTo: { name: 'Camille Martin', address: 'camille@exemple.fr' },
      messageId: '<j-1@valentin-fortin.pro>',
    });
    expect(sendMail.mock.calls[1]?.[0].messageId).toBe('<j-1@valentin-fortin.pro>');
  });

  it('bounds the SMTP timeouts well below the delivery lease', (): void => {
    new NodemailerMailSender({ url: 'smtps://u:p@smtp.example:465', from: 'a@b.c' });
    expect(createTransport).toHaveBeenCalledWith({
      url: 'smtps://u:p@smtp.example:465',
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 30_000,
    });
  });

  it('only logs with the json: transport, and falls back to localhost for the Message-ID', async (): Promise<void> => {
    const log: Mock<(line: string) => void> = vi.fn<(line: string) => void>();
    const sender: NodemailerMailSender = new NodemailerMailSender(
      { url: 'json:', from: 'Portfolio' },
      log,
    );
    await sender.send(mail);
    expect(createTransport).toHaveBeenCalledWith({ jsonTransport: true });
    expect(sendMail.mock.calls[0]?.[0].messageId).toBe('<j-1@localhost>');
    expect(log).toHaveBeenCalledWith('Mail not sent (json: transport): j-1');
  });

  it('logs nothing by default', async (): Promise<void> => {
    const sender: NodemailerMailSender = new NodemailerMailSender({
      url: 'json:',
      from: 'a@b.c',
    });
    await expect(sender.send(mail)).resolves.toEqual({ providerId: null });
  });

  it('names the earlier mails of the conversation', async (): Promise<void> => {
    const sender: NodemailerMailSender = new NodemailerMailSender({
      url: 'smtp://localhost:1025',
      from: 'noreply@exemple.test',
    });
    await sender.send({ ...mail, thread: ['j-a', 'j-b'] });
    expect(sendMail.mock.calls[0]?.[0]).toMatchObject({
      inReplyTo: '<j-b@exemple.test>',
      references: ['<j-a@exemple.test>', '<j-b@exemple.test>'],
    });
  });

  it.each([
    [{ code: 'EENVELOPE', responseCode: 550 }, 'rejected:EENVELOPE-550', false],
    [{ code: 'EENVELOPE', responseCode: 451 }, 'unreachable:EENVELOPE-451', true],
    [{ code: 'EAUTH', responseCode: 535 }, 'unreachable:EAUTH-535', true],
    [{ code: 'ETIMEDOUT' }, 'unreachable:ETIMEDOUT', true],
    [{ code: 'camille@exemple.fr' }, 'unreachable:UNKNOWN', true],
    [undefined, 'unreachable:UNKNOWN', true],
  ])('reduces %o to %s', async (fields, message, retryable): Promise<void> => {
    sendMail.mockRejectedValueOnce(
      fields && Object.assign(new Error('550 <camille@exemple.fr> unknown'), fields),
    );
    const sender: NodemailerMailSender = new NodemailerMailSender({
      url: 'smtp://localhost:1025',
      from: 'noreply@exemple.test',
    });
    const error: unknown = await sender.send(mail).catch((reason: unknown): unknown => reason);
    expect(error).toBeInstanceOf(MailDeliveryError);
    expect(error).toMatchObject({ message, retryable, notBefore: null });
    expect(String((error as Error).stack)).not.toContain('camille');
  });
});

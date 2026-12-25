import { MailDeliveryError, type OutgoingMail } from '@vfortin/contact-application';
import type { Mock } from 'vitest';
import { ResendMailSender } from '@internal/contact-adapters-out/lib/mail/resend-mail/resend-mail.sender';

/**
 * Constant mail
 * @readonly
 *
 * @description
 * Mail whose names and thread must not reach the API.
 *
 * @type {OutgoingMail}
 */
const mail: OutgoingMail = {
  key: 'j-1',
  to: { name: 'Camille "x" <b@exemple.fr>', email: 'camille@exemple.fr' },
  replyTo: { name: 'Portfolio', email: 'contact@exemple.test' },
  subject: 'Objet',
  html: '<p>Texte</p>',
  text: 'Texte',
  headers: { 'Auto-Submitted': 'auto-replied' },
  thread: ['j-0'],
};

/**
 * Constant request
 * @readonly
 *
 * @description
 * HTTP client of the tests; the real API is never called.
 *
 * @type {Mock<typeof fetch>}
 */
const request: Mock<typeof fetch> = vi.fn<typeof fetch>();

/**
 * Constant sender
 * @readonly
 *
 * @description
 * Sender under test, one minute before midnight UTC.
 *
 * @type {ResendMailSender}
 */
const sender: ResendMailSender = new ResendMailSender(
  { apiKey: 'test-key', from: 'Portfolio <noreply@exemple.test>' },
  request,
  (): Date => new Date('2026-12-31T23:59:00Z'),
);

describe('ResendMailSender', (): void => {
  beforeEach((): void => {
    request.mockReset();
  });

  it('posts the same request on every attempt, under the key of the mail', async (): Promise<void> => {
    request.mockImplementation(async (): Promise<Response> => Response.json({ id: 'r-1' }));
    await expect(sender.send(mail)).resolves.toEqual({ providerId: 'r-1' });
    await sender.send(mail);
    const [url, init] = request.mock.calls[0] ?? [];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init).toMatchObject({
      method: 'POST',
      redirect: 'error',
      headers: {
        Authorization: 'Bearer test-key',
        'Idempotency-Key': 'contact/j-1',
        'User-Agent': 'contact-service/1.0',
      },
    });
    expect(JSON.parse(String(init?.body))).toEqual({
      from: 'Portfolio <noreply@exemple.test>',
      to: ['camille@exemple.fr'],
      reply_to: 'contact@exemple.test',
      subject: 'Objet',
      html: '<p>Texte</p>',
      text: 'Texte',
      headers: { 'Auto-Submitted': 'auto-replied' },
    });
    expect(request.mock.calls[1]?.[1]?.body).toBe(init?.body);
  });

  it('accepts an answer without an identifier', async (): Promise<void> => {
    request.mockResolvedValue(new Response('ok'));
    await expect(sender.send(mail)).resolves.toEqual({ providerId: null });
  });

  it.each([
    [429, 'rate_limit_exceeded', 'unreachable', true],
    [409, 'concurrent_idempotent_requests', 'uncertain', true],
    [409, 'invalid_idempotent_request', 'uncertain', false],
    [429, 'monthly_quota_exceeded', 'quota', false],
    [500, 'application_error', 'unreachable', true],
    [403, 'validation_error', 'rejected', false],
    [401, 'missing_api_key', 'rejected', false],
  ])('classifies %i %s as %s', async (status, name, failure, retryable): Promise<void> => {
    request.mockResolvedValue(
      Response.json({ name, message: 'camille@exemple.fr refused' }, { status }),
    );
    const error: unknown = await sender.send(mail).catch((reason: unknown): unknown => reason);
    expect(error).toBeInstanceOf(MailDeliveryError);
    expect(error).toMatchObject({
      message: `${failure}:${name}`,
      failure,
      retryable,
      notBefore: null,
    });
  });

  it('waits for midnight UTC after the daily quota', async (): Promise<void> => {
    request.mockResolvedValue(Response.json({ name: 'daily_quota_exceeded' }, { status: 429 }));
    await expect(sender.send(mail)).rejects.toMatchObject({
      failure: 'quota',
      notBefore: new Date('2027-01-01T00:00:00Z'),
    });
  });

  it.each([
    [502, 'unreachable:http-502', true],
    [429, 'unreachable:http-429', true],
    [403, 'rejected:http-403', false],
    // The idempotency key is what conflicts here: the mail may have been accepted.
    [409, 'uncertain:http-409', true],
  ])('classifies an answer of an intermediary (%i)', async (status, message, retryable) => {
    request.mockResolvedValue(new Response('<html>', { status }));
    await expect(sender.send(mail)).rejects.toMatchObject({ message, retryable });
  });

  it.each([
    [new TypeError('fetch failed for camille@exemple.fr'), 'unreachable:network'],
    [new DOMException('late', 'TimeoutError'), 'unreachable:timeout'],
  ])('tries again when the API cannot be reached (%s)', async (cause, message): Promise<void> => {
    request.mockRejectedValue(cause);
    await expect(sender.send(mail)).rejects.toMatchObject({ message, retryable: true });
  });
});

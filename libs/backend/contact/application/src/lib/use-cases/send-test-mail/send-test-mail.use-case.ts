import { RateLimitedError } from '@internal/contact-application/lib/errors/application-error';
import type { MailPreviewRequest } from '@internal/contact-application/lib/mail/mail-composer';
import type { RenderedMail } from '@internal/contact-application/lib/mail/mail-renderer';
import { SITE_NAME, type MailSettings } from '@internal/contact-application/lib/mail/mail-settings';
import type {
  Clock,
  IdGenerator,
  MailSender,
  RateLimit,
  RateLimiter,
} from '@internal/contact-application/lib/ports/contact/contact.ports';
import type { PreviewMail } from '@internal/contact-application/lib/use-cases/preview-mail/preview-mail.use-case';

/**
 * Constant TEST_MAIL_RATE_LIMIT
 * @readonly
 *
 * @description
 * Test mails accepted per hour.
 *
 * @type {RateLimit}
 */
export const TEST_MAIL_RATE_LIMIT: RateLimit = { limit: 5, windowMs: 60 * 60 * 1000 };

/**
 * Class SendTestMail
 * @class SendTestMail
 *
 * @description
 * Sends a preview to the owner at once, without the outbox, so that a refusal of the transport is seen
 * immediately. The recipient is the configured one; the request cannot name another.
 */
export class SendTestMail {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Stores the ports, the renderer of the previews and the addresses.
   * @param {PreviewMail} preview - Renderer of the text.
   * @param {MailSender} mailer - Active transport.
   * @param {RateLimiter} rateLimiter - Shared counters.
   * @param {Clock} clock - Instant of the test.
   * @param {IdGenerator} ids - Key of the mail.
   * @param {MailSettings} settings - Addresses of the mails.
   */
  public constructor(
    private readonly preview: PreviewMail,
    private readonly mailer: MailSender,
    private readonly rateLimiter: RateLimiter,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly settings: MailSettings,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method execute
   * @method execute
   *
   * @description
   * Renders and sends the mail.
   * @param {MailPreviewRequest} request - Text being edited.
   * @returns {Promise<void>} Completion once the transport accepted the mail.
   * @throws {InvalidMailError} When a variable is unknown.
   * @throws {RateLimitedError} When the hourly limit is reached.
   * @throws {MailDeliveryError} When the transport refuses the mail or cannot be reached.
   */
  public async execute(request: MailPreviewRequest): Promise<void> {
    const mail: RenderedMail = this.preview.execute(request);
    if (!(await this.rateLimiter.consume('contact-test', TEST_MAIL_RATE_LIMIT, this.clock.now()))) {
      throw new RateLimitedError();
    }
    await this.mailer.send({
      key: this.ids.next(),
      to: { name: '', email: this.settings.notifyTo },
      replyTo: { name: SITE_NAME, email: this.settings.replyTo },
      ...mail,
      subject: `[Test] ${mail.subject}`,
      headers: { 'Auto-Submitted': 'auto-generated' },
      thread: [],
    });
  }
  // #endregion
}

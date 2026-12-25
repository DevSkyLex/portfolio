import type { AdminMailSettings } from '@vfortin/contact-web-data-access';

/**
 * Constant MAIL_TRANSPORT_NAMES
 *
 * @description
 * Name of each way out of the mails.
 *
 * @type {Readonly<Record<AdminMailSettings['transport'], string>>}
 */
export const MAIL_TRANSPORT_NAMES: Readonly<Record<AdminMailSettings['transport'], string>> = {
  smtp: 'SMTP',
  resend: 'Resend',
};

/**
 * Constant MAIL_GUIDE_URL
 *
 * @description
 * Section of the deployment guide about the way out of the mails, in the repository of the site.
 *
 * @type {string}
 */
export const MAIL_GUIDE_URL: string =
  'https://github.com/DevSkyLex/portfolio/blob/main/docs/operations/deployment.md#mail-transport-and-replies-d63';

/**
 * Constant LEGAL_PATH
 *
 * @description
 * Page of the administration that holds the privacy policy.
 *
 * @type {string}
 */
export const LEGAL_PATH: string = '/admin/legal';

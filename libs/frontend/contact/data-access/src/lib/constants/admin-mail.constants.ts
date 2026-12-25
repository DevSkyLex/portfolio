import { API_PREFIX } from '@vfortin/web-http';

/**
 * Constant ADMIN_MAIL_URL
 *
 * @description
 * Same-origin administrator endpoint of the mails, followed by `/settings`, `/templates`, `/preview` or `/test`.
 *
 * @type {string}
 */
export const ADMIN_MAIL_URL: string = `${API_PREFIX}/contact/admin/mail`;

/**
 * Constant MAIL_TEXT_LIMITS
 *
 * @description
 * Bounds of the replies and the templates, duplicated from the shared contract so the browser does not load
 * Zod; the data-access spec checks parity.
 *
 * @type {{ readonly name: 80; readonly subject: 200; readonly body: 5000 }}
 */
export const MAIL_TEXT_LIMITS = { name: 80, subject: 200, body: 5000 } as const;

/**
 * Constant REPLY_REFRESH_MS
 *
 * @description
 * Delay between two readings of the replies while one waits for the worker.
 *
 * @type {number}
 */
export const REPLY_REFRESH_MS = 5000 as const;

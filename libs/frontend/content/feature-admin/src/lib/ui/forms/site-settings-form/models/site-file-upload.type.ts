import type { AdminMedia } from '@vfortin/content-web-data-access/admin';

/**
 * Type SiteFileUpload
 * @type SiteFileUpload
 *
 * @description
 * Upload supplied by the page: stores one file and resolves to its media, or rejects with the failure of the
 * request, which the form explains in the words of the file.
 */
export type SiteFileUpload = (file: File) => Promise<AdminMedia>;

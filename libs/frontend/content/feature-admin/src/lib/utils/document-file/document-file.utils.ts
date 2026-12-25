import { HttpErrorResponse } from '@angular/common/http';
import { ADMIN_MEDIA_LIMITS } from '@vfortin/content-web-data-access/admin';
import { mediaUploadError } from '@internal/content-web-feature-admin/lib/utils/media-upload-error/media-upload-error.utils';

/**
 * Function documentFileError
 *
 * @description
 * Checks a chosen or dropped document against the upload limits before sending it, so that a file the API
 * would refuse (415, 413) is reported at once.
 *
 * @param {File} file - Candidate file.
 *
 * @returns {string | null} The localized reason of the refusal, or `null` when the file can be sent.
 */
export function documentFileError(file: File): string | null {
  const name: string = file.name;
  if (!ADMIN_MEDIA_LIMITS.documentTypes.includes(file.type))
    return $localize`:@@admin.document.type:«\u00a0${name}:name:\u00a0» n’est pas un fichier PDF.`;
  return file.size > ADMIN_MEDIA_LIMITS.documentBytes
    ? $localize`:@@admin.document.size:«\u00a0${name}:name:\u00a0» dépasse 5\u00a0Mo.`
    : null;
}

/**
 * Function documentUploadError
 *
 * @description
 * Localized reason of a refused document upload: the reasons about the file name a PDF, the others are
 * those of an image (`mediaUploadError`).
 *
 * @param {unknown} error - Failure of the upload request.
 *
 * @returns {string} Readable reason.
 */
export function documentUploadError(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) return mediaUploadError(error);
  const code: unknown = (error.error as { code?: unknown } | null)?.code;
  if (error.status === 413 || code === 'content.media-too-large')
    return $localize`:@@admin.document.tooLarge:Le fichier dépasse 5\u00a0Mo.`;
  if (error.status === 415 || code === 'content.media-unsupported')
    return $localize`:@@admin.document.unsupported:Le fichier n’est pas un PDF lisible.`;
  return error.status >= 400 && error.status < 500
    ? $localize`:@@admin.document.rejected:Le fichier a été refusé.`
    : mediaUploadError(error);
}

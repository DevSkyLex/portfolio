import { HttpErrorResponse } from '@angular/common/http';

/**
 * Function mediaUploadError
 *
 * @description
 * Localized reason of a refused image upload, from the media problem codes (`MEDIA_ERROR_CODES`; the
 * browser imports no value from the contracts, D10).
 *
 * @param {unknown} error - Failure of the upload request.
 *
 * @returns {string} Readable reason.
 */
export function mediaUploadError(error: unknown): string {
  if (!(error instanceof HttpErrorResponse))
    return $localize`:@@admin.project.upload.unexpected:Une erreur inattendue est survenue.`;
  const code: unknown = (error.error as { code?: unknown } | null)?.code;
  if (error.status === 413 || code === 'content.media-too-large')
    return $localize`:@@admin.project.upload.tooLarge:L’image dépasse 10 Mo.`;
  if (error.status === 415 || code === 'content.media-unsupported')
    return $localize`:@@admin.project.upload.unsupported:Format non pris en charge\u00a0: JPEG, PNG, WebP, AVIF ou GIF.`;
  if (error.status === 0)
    return $localize`:@@admin.project.upload.offline:La connexion est indisponible. Réessayez.`;
  return error.status >= 500
    ? $localize`:@@admin.project.upload.server:Le service ne répond pas. Réessayez dans un moment.`
    : $localize`:@@admin.project.upload.rejected:L’image a été refusée.`;
}

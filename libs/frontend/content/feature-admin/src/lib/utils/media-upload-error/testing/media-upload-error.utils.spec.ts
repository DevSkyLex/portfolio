import { HttpErrorResponse } from '@angular/common/http';
import { mediaUploadError } from '@internal/content-web-feature-admin/lib/utils/media-upload-error/media-upload-error.utils';

describe('mediaUploadError', (): void => {
  it.each([
    [413, null, 'L’image dépasse 10 Mo.'],
    [400, 'content.media-too-large', 'L’image dépasse 10 Mo.'],
    [415, null, 'Format non pris en charge\u00a0: JPEG, PNG, WebP, AVIF ou GIF.'],
    [
      422,
      'content.media-unsupported',
      'Format non pris en charge\u00a0: JPEG, PNG, WebP, AVIF ou GIF.',
    ],
    [0, null, 'La connexion est indisponible. Réessayez.'],
    [503, null, 'Le service ne répond pas. Réessayez dans un moment.'],
    [400, null, 'L’image a été refusée.'],
  ])('words the status %i with the code %s', (status, code, message): void => {
    expect(mediaUploadError(new HttpErrorResponse({ status, error: code ? { code } : null }))).toBe(
      message,
    );
  });

  it('words a failure that is not an answer', (): void => {
    expect(mediaUploadError(new TypeError('x'))).toBe('Une erreur inattendue est survenue.');
  });
});

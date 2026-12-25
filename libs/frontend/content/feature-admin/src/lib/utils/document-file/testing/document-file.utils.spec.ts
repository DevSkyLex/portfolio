import { HttpErrorResponse } from '@angular/common/http';
import {
  documentFileError,
  documentUploadError,
} from '@internal/content-web-feature-admin/lib/utils/document-file/document-file.utils';

/**
 * Function file
 *
 * @description
 * Builds a file of the supplied type whose reported size is `size` bytes, without allocating it.
 *
 * @param {string} name - File name.
 * @param {string} type - Media type.
 * @param {number} size - Reported size in bytes.
 *
 * @returns {File} Candidate file.
 */
function file(name: string, type: string, size: number = 10): File {
  const candidate: File = new File(['x'], name, { type });
  Object.defineProperty(candidate, 'size', { value: size });
  return candidate;
}

/**
 * Function refusal
 *
 * @description
 * Failure of an upload.
 *
 * @param {number} status - Status.
 * @param {string} [code] - Problem code.
 *
 * @returns {HttpErrorResponse} Failure.
 */
const refusal = (status: number, code?: string): HttpErrorResponse =>
  new HttpErrorResponse({ status, error: code === undefined ? null : { code } });

describe('documentFileError', (): void => {
  it('accepts a PDF up to 5 MiB', (): void => {
    expect(documentFileError(file('cv.pdf', 'application/pdf', 5 * 1024 * 1024))).toBeNull();
    expect(documentFileError(file('cv.pdf', 'application/pdf', 5 * 1024 * 1024 + 1))).toBe(
      '«\u00a0cv.pdf\u00a0» dépasse 5\u00a0Mo.',
    );
  });

  it('refuses another type before its size', (): void => {
    expect(documentFileError(file('cv.docx', 'application/msword', 9 * 1024 * 1024))).toBe(
      '«\u00a0cv.docx\u00a0» n’est pas un fichier PDF.',
    );
  });
});

describe('documentUploadError', (): void => {
  it('names a PDF in the reasons that are about the file', (): void => {
    expect(documentUploadError(refusal(413))).toBe('Le fichier dépasse 5\u00a0Mo.');
    expect(documentUploadError(refusal(400, 'content.media-too-large'))).toBe(
      'Le fichier dépasse 5\u00a0Mo.',
    );
    expect(documentUploadError(refusal(415, 'content.media-unsupported'))).toBe(
      'Le fichier n’est pas un PDF lisible.',
    );
    expect(documentUploadError(refusal(422))).toBe('Le fichier a été refusé.');
  });

  it('never speaks of an image when the network or the service fails', (): void => {
    for (const error of [refusal(0), refusal(503), new Error('boom')]) {
      const reason: string = documentUploadError(error);
      expect(reason).not.toBe('');
      expect(reason).not.toMatch(/image/i);
    }
  });
});

import {
  BadRequestException,
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
  PayloadTooLargeException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { MediaMissingError, MediaTooLargeError } from '@vfortin/content-application';
import { MEDIA_UPLOAD_LIMITS } from '@vfortin/content-contracts';
import type { Observable } from 'rxjs';

/**
 * Constant MEDIA_MAX_BYTES
 *
 * @description
 * Largest accepted image, uploaded or downloaded from a URL (`MEDIA_UPLOAD_LIMITS.bytes`), for the
 * composition, which reads no contract.
 *
 * @type {number}
 */
export const MEDIA_MAX_BYTES: number = MEDIA_UPLOAD_LIMITS.bytes;

/**
 * Constant MEDIA_VIDEO_MAX_BYTES
 *
 * @description
 * Largest accepted MP4 video (`MEDIA_UPLOAD_LIMITS.videoBytes`, D57), for the composition; Multer
 * reads up to this size and the use case holds images to `MEDIA_MAX_BYTES`.
 *
 * @type {number}
 */
export const MEDIA_VIDEO_MAX_BYTES: number = MEDIA_UPLOAD_LIMITS.videoBytes;

/**
 * Constant MEDIA_DOCUMENT_MAX_BYTES
 *
 * @description
 * Largest accepted PDF document (`MEDIA_UPLOAD_LIMITS.documentBytes`, D62), for the composition.
 *
 * @type {number}
 */
export const MEDIA_DOCUMENT_MAX_BYTES: number = MEDIA_UPLOAD_LIMITS.documentBytes;

/**
 * Class MediaUploadInterceptor
 * @class MediaUploadInterceptor
 *
 * @description
 * Reads the multipart upload into memory with Multer (D40): one part, the file field only, at most
 * `MEDIA_UPLOAD_LIMITS.videoBytes` (images and documents are held to their own limit by the use case). Multer stops
 * reading at the first limit; its errors become the media
 * problems (`content.media-too-large`, `content.media-missing`). Guards run before interceptors, so
 * `@AdminOnly` rejects an anonymous upload before a byte of it is parsed.
 */
@Injectable()
export class MediaUploadInterceptor implements NestInterceptor {
  // #region Properties
  /**
   * Property files
   * @readonly
   *
   * @description
   * Nest Multer interceptor with memory storage and no file filter: the image processor decides
   * what an image is, not the client-declared type.
   */
  private readonly files: NestInterceptor = new (FileInterceptor(MEDIA_UPLOAD_LIMITS.field, {
    limits: { fileSize: MEDIA_UPLOAD_LIMITS.videoBytes, files: 1, fields: 0, parts: 1 },
  }))();
  // #endregion

  // #region Methods
  /**
   * Method intercept
   * @method intercept
   *
   * @description
   * Parses the upload, then hands over to the route.
   *
   * @param {ExecutionContext} context - Request context.
   * @param {CallHandler} next - Route handler.
   * @throws {MediaTooLargeError} When the file exceeds the size limit.
   * @throws {MediaMissingError} When the multipart body has other fields, files or parts.
   * @returns {Promise<Observable<unknown>>} Route result.
   */
  public async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    try {
      return await (this.files.intercept(context, next) as Promise<Observable<unknown>>);
    } catch (error: unknown) {
      if (error instanceof PayloadTooLargeException) {
        throw new MediaTooLargeError();
      }
      if (error instanceof BadRequestException) {
        throw new MediaMissingError(
          `Send one image, MP4 video or PDF document in the "file" field (${error.message}).`,
        );
      }
      throw error;
    }
  }
  // #endregion
}

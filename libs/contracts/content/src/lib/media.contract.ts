import { z } from 'zod/mini';

/**
 * Constant MEDIA_UPLOAD_LIMITS
 *
 * @description
 * Upload bounds of the administrator media endpoint (D40, D57, D62): the multipart field name, the
 * largest image and the formats decoded before re-encoding to WebP, the largest video and the largest
 * document with their formats, both kept as sent.
 */
export const MEDIA_UPLOAD_LIMITS = {
  field: 'file',
  bytes: 10 * 1024 * 1024,
  types: ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'],
  videoBytes: 50 * 1024 * 1024,
  videoTypes: ['video/mp4'],
  documentBytes: 5 * 1024 * 1024,
  documentTypes: ['application/pdf'],
} as const;

/**
 * Constant MediaDtoSchema
 *
 * @description
 * Uploaded media as the administrator sees it: its id, its kind, the URL of its full WebP, of its MP4
 * (D57) or of its PDF (D62), its display size, 0 by 0 for a document, and the size of that file in
 * bytes.
 */
export const MediaDtoSchema = z
  .object({
    id: z.uuid(),
    kind: z.enum(['image', 'video', 'document']),
    src: z.string().check(z.regex(/^\/media\/[0-9a-f-]{36}\.(?:webp|mp4|pdf)$/)),
    width: z.int().check(z.nonnegative()),
    height: z.int().check(z.nonnegative()),
    bytes: z.int().check(z.positive()),
  })
  .check(
    z.refine(
      ({ kind, width, height }): boolean => kind === 'document' || (width > 0 && height > 0),
      { message: 'An image or a video has a size.', path: ['width'] },
    ),
  );

/**
 * Type MediaDto
 * @type MediaDto
 *
 * @description
 * Response of a media upload, also listed with each administrator project for the media it references.
 */
export type MediaDto = z.infer<typeof MediaDtoSchema>;

/**
 * Constant MEDIA_ERROR_CODES
 *
 * @description
 * Stable problem codes of the media upload and of revisions referencing media.
 */
export const MEDIA_ERROR_CODES = {
  missing: 'content.media-missing',
  tooLarge: 'content.media-too-large',
  unsupported: 'content.media-unsupported',
  notFound: 'content.media-not-found',
} as const;

import type { MediaKind, MediaRecord } from '@vfortin/content-application';
import type { MediaDto, PublicFigureDto, PublicImageDto } from '@vfortin/content-contracts';

/**
 * Constant EXTENSIONS
 *
 * @description
 * Extension of the main file of each kind of media.
 */
const EXTENSIONS: Readonly<Record<MediaKind, string>> = {
  image: 'webp',
  video: 'mp4',
  document: 'pdf',
};

/**
 * Function fileSrc
 *
 * @description
 * Public URL of the main file of a media: the full WebP, the MP4 (D57) or the PDF (D62).
 *
 * @param {MediaRecord} record - Media row.
 * @returns {string} Root-relative URL.
 */
export function fileSrc(record: MediaRecord): string {
  return `/media/${record.id}.${EXTENSIONS[record.kind]}`;
}

/**
 * Function mediaSrc
 *
 * @description
 * Public URL of a media rendition, served at `/media/` by Nginx (or by the service in development).
 *
 * @param {string} id - Media identifier.
 * @param {string} suffix - Rendition suffix: empty for the full image, `-960` for the small one.
 * @returns {string} Root-relative URL.
 */
function mediaSrc(id: string, suffix: '' | '-960' = ''): string {
  return `/media/${id}${suffix}.webp`;
}

/**
 * Function toMediaDto
 *
 * @description
 * Presents a stored media to the administrator.
 *
 * @param {MediaRecord} record - Media row.
 * @returns {MediaDto} Media DTO.
 */
export function toMediaDto(record: MediaRecord): MediaDto {
  return {
    id: record.id,
    kind: record.kind,
    src: fileSrc(record),
    width: record.width,
    height: record.height,
    bytes: record.bytes,
  };
}

/**
 * Function toPublicImage
 *
 * @description
 * Resolves a stored media for the public snapshot, with its 960 px rendition when it has one.
 *
 * @param {MediaRecord} record - Media row.
 * @returns {PublicImageDto} Public image.
 */
export function toPublicImage(record: MediaRecord): PublicImageDto {
  return {
    src: mediaSrc(record.id),
    small: record.hasSmall ? mediaSrc(record.id, '-960') : null,
    width: record.width,
    height: record.height,
  };
}

/**
 * Function toPublicFigure
 *
 * @description
 * Resolves a figure's media for the public snapshot: an image with its renditions, or a video (D57).
 *
 * @param {MediaRecord} record - Stored media.
 * @param {string} alt - Localized alternative text.
 * @param {string} caption - Localized caption.
 * @returns {PublicFigureDto} Public figure.
 */
export function toPublicFigure(record: MediaRecord, alt: string, caption: string): PublicFigureDto {
  return record.kind === 'video'
    ? {
        kind: 'video',
        src: fileSrc(record),
        small: null,
        width: record.width,
        height: record.height,
        alt,
        caption,
      }
    : { kind: 'image', ...toPublicImage(record), alt, caption };
}

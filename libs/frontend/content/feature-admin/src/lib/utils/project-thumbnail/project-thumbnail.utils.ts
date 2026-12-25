import type { AdminMedia, AdminProject } from '@vfortin/content-web-data-access/admin';

/** Width above which the content service also stores a rendition of this width (D40). */
const SMALL_RENDITION_WIDTH: number = 960;

/**
 * Function projectThumbnail
 *
 * @description
 * Lightest stored file of an article's cover, for the thumbnail of its row: the 960 px rendition,
 * which exists for every wider image, else the full image.
 *
 * @param {Pick<AdminProject, 'cover' | 'media'>} project - Article with its referenced media.
 *
 * @returns {string | null} Same-origin URL, or `null` without a cover image.
 */
export function projectThumbnail(project: Pick<AdminProject, 'cover' | 'media'>): string | null {
  const image: AdminMedia | undefined = project.media.find(
    (media: AdminMedia): boolean => media.kind === 'image' && media.id === project.cover?.media,
  );
  if (!image) return null;
  return image.width > SMALL_RENDITION_WIDTH
    ? image.src.replace(/\.webp$/, `-${SMALL_RENDITION_WIDTH}.webp`)
    : image.src;
}

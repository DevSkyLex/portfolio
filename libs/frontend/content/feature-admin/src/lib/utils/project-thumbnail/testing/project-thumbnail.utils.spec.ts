import type { AdminMedia, AdminProject } from '@vfortin/content-web-data-access/admin';
import { projectThumbnail } from '@internal/content-web-feature-admin/lib/utils/project-thumbnail/project-thumbnail.utils';

/** Cover referencing the media `m1`. */
const cover: AdminProject['cover'] = { media: 'm1', alt: { fr: '' } };

/**
 * Function media
 *
 * @description
 * Builds a referenced media.
 *
 * @param {Partial<AdminMedia>} fields - Overrides.
 * @returns {AdminMedia} Media.
 */
function media(fields: Partial<AdminMedia> = {}): AdminMedia {
  return {
    id: 'm1',
    kind: 'image',
    src: '/media/m1.webp',
    width: 1600,
    height: 900,
    bytes: 1000,
    ...fields,
  };
}

describe('projectThumbnail', (): void => {
  it('takes the 960 px rendition of a wider cover', (): void => {
    expect(
      projectThumbnail({ cover, media: [media({ id: 'm2', src: '/media/m2.webp' }), media()] }),
    ).toBe('/media/m1-960.webp');
  });

  it('takes the full image when no rendition was stored', (): void => {
    expect(projectThumbnail({ cover, media: [media({ width: 960 })] })).toBe('/media/m1.webp');
  });

  it('has none without a cover, its media or an image', (): void => {
    expect(projectThumbnail({ cover: null, media: [media()] })).toBeNull();
    expect(projectThumbnail({ cover, media: [] })).toBeNull();
    expect(projectThumbnail({ cover, media: [media({ kind: 'video' })] })).toBeNull();
  });
});

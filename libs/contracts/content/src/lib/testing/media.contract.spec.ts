import { MediaDtoSchema } from '@internal/content-contracts/lib/media.contract';
import project from '@internal/content-contracts/lib/testing/admin-project.fixture.json';
import settings from '@internal/content-contracts/lib/testing/admin-site-settings.fixture.json';

describe('MediaDtoSchema', (): void => {
  it('accepts the media listed by the administrator fixture', (): void => {
    expect(
      project.media.map((media: unknown): boolean => MediaDtoSchema.safeParse(media).success),
    ).toEqual([true, true]);
  });

  it('accepts a document without a size, and refuses an image without one', (): void => {
    const [image, document]: typeof settings.media = settings.media;
    expect(MediaDtoSchema.safeParse(document).success).toBe(true);
    expect(MediaDtoSchema.safeParse({ ...image, width: 0 }).success).toBe(false);
    expect(MediaDtoSchema.safeParse({ ...image, height: 0 }).success).toBe(false);
  });

  it('rejects a source outside the media directory', (): void => {
    expect(
      MediaDtoSchema.safeParse({ ...project.media[0], src: '/assets/cover.webp' }).success,
    ).toBe(false);
  });
});

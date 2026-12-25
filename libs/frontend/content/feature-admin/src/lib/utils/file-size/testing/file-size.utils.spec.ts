import { fileSize } from '@internal/content-web-feature-admin/lib/utils/file-size/file-size.utils';

describe('fileSize', (): void => {
  it('counts whole kilobytes, never zero, then megabytes with one decimal', (): void => {
    const sizes: readonly string[] = [120, 184_900, 1_000_000, 4_960_000].map(
      (bytes: number): string => fileSize(bytes, 'fr').replace(/\s/g, ' '),
    );
    expect(sizes).toEqual(['1 ko', '185 ko', '1 Mo', '5 Mo']);
    expect(fileSize(1_240_000, 'fr').replace(/\s/g, ' ')).toBe('1,2 Mo');
  });

  it('follows the language of the administration', (): void => {
    expect(fileSize(1_240_000, 'en').replace(/\s/g, ' ')).toBe('1.2 MB');
  });
});

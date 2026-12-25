import { mediaTime } from '@internal/content-web-ui/lib/article/components/article-video/utils/media-time/media-time.utils';

describe('mediaTime', (): void => {
  it.each([
    [0, '0:00'],
    [9.96, '0:09'],
    [61.07, '1:01'],
    [3725, '1:02:05'],
    [Number.NaN, '0:00'],
    [Number.POSITIVE_INFINITY, '0:00'],
  ])('writes %d s as %s', (seconds: number, text: string): void => {
    expect(mediaTime(seconds)).toBe(text);
  });
});

import {
  CoverNotImageError,
  MediaMissingError,
  MediaTooLargeError,
  MediaUnreachableError,
  UnsupportedMediaError,
} from '@internal/content-application/lib/errors/application-error';
import { ImportRemoteMedia } from '@internal/content-application/lib/use-cases/import-remote-media/import-remote-media.use-case';
import type {
  MediaRecord,
  MediaUploadLimits,
} from '@internal/content-application/lib/ports/content/content.ports';
import {
  MEDIA_GRACE_MS,
  PurgeMedia,
} from '@internal/content-application/lib/use-cases/purge-media/purge-media.use-case';
import { UploadMedia } from '@internal/content-application/lib/use-cases/upload-media/upload-media.use-case';
import { assertImageCover } from '@internal/content-application/lib/use-cases/revise-article/revise-article.use-case';
import {
  FakeImageProcessor,
  FakeVideoProbe,
  FixedClock,
  InMemoryMediaRepository,
  InMemoryMediaStorage,
  SequenceIds,
  mediaRecord,
} from '@internal/content-application/lib/testing/content.fakes';

/**
 * Function bytes
 *
 * @description
 * Encodes a test payload.
 *
 * @param {string} value - Payload text.
 * @returns {Uint8Array} Payload bytes.
 */
const bytes = (value: string): Uint8Array => new TextEncoder().encode(value);

/**
 * Interface MediaHarness
 *
 * @description
 * Fakes and use cases of the media tests.
 */
interface MediaHarness {
  readonly media: InMemoryMediaRepository;
  readonly storage: InMemoryMediaStorage;
  readonly processor: FakeImageProcessor;
  readonly clock: FixedClock;
  readonly upload: UploadMedia;
  readonly purge: PurgeMedia;
}

/**
 * Function setup
 *
 * @description
 * Wires the media use cases to fresh fakes.
 *
 * @param {readonly MediaRecord[]} initial - Initial media rows.
 * @returns {MediaHarness} Fakes and use cases.
 */
function setup(
  initial: readonly MediaRecord[] = [],
  limits: MediaUploadLimits = { imageBytes: 1000, videoBytes: 2000, documentBytes: 500 },
): MediaHarness {
  const media: InMemoryMediaRepository = new InMemoryMediaRepository(initial);
  const storage: InMemoryMediaStorage = new InMemoryMediaStorage();
  const processor: FakeImageProcessor = new FakeImageProcessor();
  const clock: FixedClock = new FixedClock();
  return {
    media,
    storage,
    processor,
    clock,
    upload: new UploadMedia(
      media,
      processor,
      storage,
      new SequenceIds(),
      clock,
      new FakeVideoProbe(),
      limits,
    ),
    purge: new PurgeMedia(media, storage, clock),
  };
}

describe('UploadMedia', (): void => {
  it('writes the files, then records the media, unlinked until a project saves it', async (): Promise<void> => {
    const { upload, media, storage, clock } = setup();
    const record: MediaRecord = await upload.execute(bytes('IMGW photo'));
    expect(record).toEqual({
      id: '00000000-0000-4000-8000-000000000001',
      kind: 'image',
      width: 2400,
      height: 600,
      bytes: 3,
      sha256: expect.stringMatching(/^[0-9a-f]{64}$/),
      hasSmall: true,
      createdAt: clock.now(),
      unlinkedAt: clock.now(),
    });
    expect(storage.log).toEqual([`put:${record.id}`]);
    expect(storage.files.get(record.id)?.small).not.toBeNull();
    expect(media.rows.get(record.id)).toEqual(record);
    await expect(upload.execute(bytes('IMG small'))).resolves.toMatchObject({ hasSmall: false });
  });

  it('returns the media already uploaded with the same bytes', async (): Promise<void> => {
    const { upload, processor, clock, media } = setup();
    const first: MediaRecord = await upload.execute(bytes('IMG same'));
    clock.current = new Date('2026-11-05T10:00:00Z');
    const again: MediaRecord = await upload.execute(bytes('IMG same'));
    expect(again).toMatchObject({ id: first.id, unlinkedAt: clock.now() });
    expect(media.rows.get(first.id)?.unlinkedAt).toEqual(clock.now());
    await media.relink([first.id]);
    await expect(upload.execute(bytes('IMG same'))).resolves.toMatchObject({ unlinkedAt: null });
    expect(processor.calls).toBe(1);
  });

  it('removes the files when the row cannot be inserted', async (): Promise<void> => {
    const { upload, media, storage } = setup();
    media.failInsert = new Error('database down');
    await expect(upload.execute(bytes('IMG photo'))).rejects.toThrow('database down');
    const id: string = '00000000-0000-4000-8000-000000000001';
    expect(storage.log).toEqual([`put:${id}`, `remove:${id}`]);
    expect(storage.files.size).toBe(0);
  });

  it('refuses an empty file and an unsupported format without storing anything', async (): Promise<void> => {
    const { upload, storage, media } = setup();
    await expect(upload.execute(new Uint8Array())).rejects.toBeInstanceOf(MediaMissingError);
    await expect(upload.execute(bytes('<svg/>'))).rejects.toBeInstanceOf(UnsupportedMediaError);
    expect(storage.log).toEqual([]);
    expect(media.rows.size).toBe(0);
  });

  it('processes one upload at a time and keeps going after a failure', async (): Promise<void> => {
    const { upload, processor } = setup();
    const results: PromiseSettledResult<MediaRecord>[] = await Promise.allSettled([
      upload.execute(bytes('IMG a')),
      upload.execute(bytes('bad')),
      upload.execute(bytes('IMG c')),
    ]);
    expect(results.map((r: PromiseSettledResult<MediaRecord>): string => r.status)).toEqual([
      'fulfilled',
      'rejected',
      'fulfilled',
    ]);
    expect(processor.maxActive).toBe(1);
  });

  it('stores an MP4 video as sent, without decoding it as an image', async (): Promise<void> => {
    const { upload, processor, storage, media } = setup();
    const sent: Uint8Array = bytes('VID clip');
    const record: MediaRecord = await upload.execute(sent);
    expect(record).toMatchObject({
      kind: 'video',
      width: 1920,
      height: 1080,
      bytes: sent.byteLength,
      hasSmall: false,
    });
    expect(processor.calls).toBe(0);
    expect(storage.files.get(record.id)).toEqual({ kind: 'video', full: sent, small: null });
    expect(media.rows.get(record.id)?.kind).toBe('video');
  });

  it('holds images and videos to their own size limit', async (): Promise<void> => {
    const { upload, storage } = setup([], {
      imageBytes: 8,
      videoBytes: 12,
      documentBytes: 10,
    });
    await expect(upload.execute(bytes('IMG too long'))).rejects.toBeInstanceOf(MediaTooLargeError);
    await expect(upload.execute(bytes('VID longer clip'))).rejects.toThrow('The video exceeds');
    await expect(upload.execute(bytes('VID short'))).resolves.toMatchObject({ kind: 'video' });
    await expect(upload.execute(bytes('%PDF-1.7 long'))).rejects.toThrow('The document exceeds');
    await expect(upload.execute(bytes('%PDF-1.7'))).resolves.toMatchObject({ kind: 'document' });
    expect(storage.files.size).toBe(2);
  });

  it('stores a PDF as sent, recognised by its first bytes only', async (): Promise<void> => {
    const { upload, processor, storage, media } = setup();
    const sent: Uint8Array = bytes('%PDF-1.7 demonstration');
    const record: MediaRecord = await upload.execute(sent);
    expect(record).toMatchObject({
      kind: 'document',
      width: 0,
      height: 0,
      bytes: sent.byteLength,
      hasSmall: false,
    });
    expect(processor.calls).toBe(0);
    expect(storage.files.get(record.id)).toEqual({ kind: 'document', full: sent, small: null });
    expect(media.rows.get(record.id)?.kind).toBe('document');
    await expect(upload.execute(bytes('<b>%PDF-1.7'))).rejects.toBeInstanceOf(
      UnsupportedMediaError,
    );
  });

  it('refuses a kind its caller does not accept, even already stored', async (): Promise<void> => {
    const { upload, media } = setup();
    const sent: Uint8Array = bytes('%PDF-1.7');
    await expect(upload.execute(sent, ['image', 'video'])).rejects.toBeInstanceOf(
      UnsupportedMediaError,
    );
    expect(media.rows.size).toBe(0);
    await upload.execute(sent);
    await expect(upload.execute(sent, ['image', 'video'])).rejects.toBeInstanceOf(
      UnsupportedMediaError,
    );
  });

  it('refuses an MP4 without a readable video track', async (): Promise<void> => {
    const { upload, storage } = setup();
    await expect(upload.execute(bytes('VIDX audio only'))).rejects.toBeInstanceOf(
      UnsupportedMediaError,
    );
    expect(storage.log).toEqual([]);
  });
});

describe('ImportRemoteMedia', (): void => {
  it('stores the downloaded image like an upload', async (): Promise<void> => {
    const { upload, media } = setup();
    const urls: string[] = [];
    const importer: ImportRemoteMedia = new ImportRemoteMedia(
      {
        fetch: async (url: string): Promise<Uint8Array> => {
          urls.push(url);
          return bytes('IMGW remote');
        },
      },
      upload,
    );
    const record: MediaRecord = await importer.execute('https://images.example/photo.png');
    expect(urls).toEqual(['https://images.example/photo.png']);
    expect(media.rows.get(record.id)).toEqual(record);
    expect(record.unlinkedAt).not.toBeNull();
  });

  it('reports a failed download with its reason, and refuses bytes that are no image', async (): Promise<void> => {
    const { upload, media } = setup();
    const failing: ImportRemoteMedia = new ImportRemoteMedia(
      {
        fetch: async (): Promise<Uint8Array> => {
          throw new Error('Refused response (404).');
        },
      },
      upload,
    );
    const error: unknown = await failing
      .execute('https://images.example/missing.png')
      .catch((reason: unknown): unknown => reason);
    expect(error).toBeInstanceOf(MediaUnreachableError);
    expect((error as MediaUnreachableError).code).toBe('content.media-unreachable');
    expect((error as MediaUnreachableError).message).toContain('Refused response (404).');
    for (const content of ['<html>', '%PDF-1.7']) {
      const page: ImportRemoteMedia = new ImportRemoteMedia(
        { fetch: async (): Promise<Uint8Array> => bytes(content) },
        upload,
      );
      await expect(page.execute('https://images.example/page')).rejects.toBeInstanceOf(
        UnsupportedMediaError,
      );
    }
    expect(media.rows.size).toBe(0);
  });
});

describe('PurgeMedia', (): void => {
  it('deletes the row, then the files, of media unreferenced for more than seven days', async (): Promise<void> => {
    const clock: FixedClock = new FixedClock();
    const old: Date = new Date(clock.now().getTime() - MEDIA_GRACE_MS - 1);
    const recent: Date = new Date(clock.now().getTime() - MEDIA_GRACE_MS + 60_000);
    const { purge, media, storage } = setup([
      mediaRecord('stale', { unlinkedAt: old }),
      mediaRecord('recent', { unlinkedAt: recent }),
      mediaRecord('linked'),
      mediaRecord('referenced', { unlinkedAt: old }),
    ]);
    media.referenced = (id: string): boolean => id === 'referenced';
    await expect(purge.execute()).resolves.toEqual({ purged: ['stale'] });
    expect([...media.rows.keys()]).toEqual(['recent', 'linked', 'referenced']);
    expect(storage.log).toEqual(['remove:stale']);
  });

  it('keeps a media referenced again between the listing and the deletion', async (): Promise<void> => {
    const old: Date = new Date('2026-01-01T00:00:00Z');
    const { purge, media, storage } = setup([mediaRecord('raced', { unlinkedAt: old })]);
    const stale: InMemoryMediaRepository['stale'] = media.stale.bind(media);
    media.stale = async (before: Date): Promise<MediaRecord[]> => {
      const candidates: MediaRecord[] = await stale(before);
      await media.relink(['raced']);
      return candidates;
    };
    await expect(purge.execute()).resolves.toEqual({ purged: [] });
    expect(media.rows.has('raced')).toBe(true);
    expect(storage.log).toEqual([]);
  });
});

describe('assertImageCover', (): void => {
  it('accepts image covers and names each video one (D57)', (): void => {
    const image: MediaRecord = { ...mediaRecord('00000000-0000-4000-8000-0000000000a1') };
    const video: MediaRecord = {
      ...mediaRecord('00000000-0000-4000-8000-0000000000a2'),
      kind: 'video',
    };
    const document: MediaRecord = {
      ...mediaRecord('00000000-0000-4000-8000-0000000000a3'),
      kind: 'document',
    };
    const check = (cover: readonly [string, string][]): void =>
      assertImageCover(new Map(cover), [image, video, document]);
    expect((): void => check([['cover', image.id]])).not.toThrow();
    expect((): void => check([])).not.toThrow();
    expect((): void => check([['cover', video.id]])).toThrow(CoverNotImageError);
    expect((): void => check([['logo', document.id]])).toThrow(CoverNotImageError);
    expect((): void =>
      check([
        ['cover', image.id],
        ['cover.phone', video.id],
      ]),
    ).toThrow(expect.objectContaining({ details: ['cover.phone'] }));
  });
});

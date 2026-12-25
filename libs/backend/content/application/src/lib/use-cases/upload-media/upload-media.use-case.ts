import {
  MediaMissingError,
  MediaTooLargeError,
  UnsupportedMediaError,
} from '@internal/content-application/lib/errors/application-error';
import type {
  Clock,
  IdGenerator,
  ImageProcessor,
  MediaKind,
  MediaRecord,
  MediaRepository,
  MediaStorage,
  MediaUploadLimits,
  ProbedVideo,
  ProcessedImage,
  VideoProbe,
} from '@internal/content-application/lib/ports/content/content.ports';

/**
 * Constant ALL_KINDS
 *
 * @description
 * Kinds of media an upload accepts unless its caller restricts them.
 */
const ALL_KINDS: readonly MediaKind[] = ['image', 'video', 'document'];

/**
 * Constant PDF_SIGNATURE
 *
 * @description
 * First bytes of a PDF file, `%PDF-`. A reader tolerates some bytes before them; the upload does not, so
 * that a stored document is a PDF from its first byte.
 */
const PDF_SIGNATURE: readonly number[] = [0x25, 0x50, 0x44, 0x46, 0x2d];

/**
 * Class UploadMedia
 * @class UploadMedia
 *
 * @description
 * Stores an uploaded image (D40), re-encoded by the image processor, an MP4 video (D57), kept as sent
 * once its header is read, or a PDF document (D62), kept as sent once its signature is read; the files
 * are written to the media storage, then recorded. Uploads run one at a time in the process, which bounds
 * the memory of decoding and keeps the SHA-256 check free of races between two identical uploads.
 */
export class UploadMedia {
  // #region Properties
  /**
   * Property queue
   *
   * @description
   * Tail of the upload chain; each upload starts once the previous one settled.
   */
  private queue: Promise<unknown> = Promise.resolve();
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Wires the media rows, the image processor, the file storage, the identifier source and the clock.
   *
   * @param {MediaRepository} media - Media rows.
   * @param {ImageProcessor} processor - Image decoder and WebP encoder.
   * @param {MediaStorage} storage - Media files.
   * @param {IdGenerator} ids - Random media identifiers.
   * @param {Clock} clock - Upload time source.
   * @param {VideoProbe} videos - MP4 recognition and display size.
   * @param {MediaUploadLimits} limits - Largest image, video and document.
   */
  public constructor(
    private readonly media: MediaRepository,
    private readonly processor: ImageProcessor,
    private readonly storage: MediaStorage,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly videos: VideoProbe,
    private readonly limits: MediaUploadLimits,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method execute
   * @method execute
   *
   * @description
   * Returns the existing media when the same bytes were uploaded before, restarting its purge grace
   * period if nothing references it. Otherwise processes the image, writes its files and inserts
   * its row, unlinked until a revision references it; the files are removed if the insert fails.
   *
   * @param {Uint8Array} bytes - Uploaded file.
   * @param {readonly MediaKind[]} accepted - Kinds the caller accepts, all by default.
   * @throws {MediaMissingError} When the file is empty.
   * @throws {MediaTooLargeError} When the file exceeds the limit of its kind.
   * @throws {UnsupportedMediaError} When the processor refuses the bytes or the kind is not accepted.
   * @returns {Promise<MediaRecord>} Stored media.
   */
  public execute(
    bytes: Uint8Array,
    accepted: readonly MediaKind[] = ALL_KINDS,
  ): Promise<MediaRecord> {
    const run: Promise<MediaRecord> = this.queue.then((): Promise<MediaRecord> =>
      this.upload(bytes, accepted),
    );
    this.queue = run.catch((): undefined => undefined);
    return run;
  }

  /**
   * Method upload
   * @method upload
   *
   * @description
   * Performs one upload once the previous one settled.
   *
   * @param {Uint8Array} bytes - Uploaded file.
   * @param {readonly MediaKind[]} accepted - Kinds the caller accepts.
   * @returns {Promise<MediaRecord>} Stored media.
   */
  private async upload(bytes: Uint8Array, accepted: readonly MediaKind[]): Promise<MediaRecord> {
    if (bytes.byteLength === 0) {
      throw new MediaMissingError('The file is empty.');
    }
    const isDocument: boolean = PDF_SIGNATURE.every(
      (byte: number, index: number): boolean => bytes[index] === byte,
    );
    const video: ProbedVideo | null = isDocument ? null : this.videos.probe(bytes);
    const kind: MediaKind = isDocument ? 'document' : video === null ? 'image' : 'video';
    if (!accepted.includes(kind)) {
      throw new UnsupportedMediaError();
    }
    const sha256: string = await digest(bytes);
    const existing: MediaRecord | null = await this.media.findBySha256(sha256);
    if (existing !== null) {
      if (existing.unlinkedAt === null) {
        return existing;
      }
      const now: Date = this.clock.now();
      await this.media.markUnlinked([existing.id], now);
      return { ...existing, unlinkedAt: now };
    }
    const limit: number = this.limits[`${kind}Bytes`];
    if (bytes.byteLength > limit) {
      throw new MediaTooLargeError(
        kind === 'image'
          ? undefined
          : `The ${kind} exceeds ${Math.floor(limit / 1024 / 1024)} MiB.`,
      );
    }
    const image: ProcessedImage | null =
      kind === 'image' ? await this.processor.process(bytes) : null;
    const full: Uint8Array = image?.full ?? bytes;
    const small: Uint8Array | null = image?.small ?? null;
    const now: Date = this.clock.now();
    const record: MediaRecord = {
      id: this.ids.next(),
      kind,
      width: image?.width ?? video?.width ?? 0,
      height: image?.height ?? video?.height ?? 0,
      bytes: full.byteLength,
      sha256,
      hasSmall: small !== null,
      createdAt: now,
      unlinkedAt: now,
    };
    // Files first: a row never points to missing files, an orphan file is removed right away.
    await this.storage.put(record.id, { kind: record.kind, full, small });
    try {
      await this.media.insert(record);
    } catch (error: unknown) {
      await this.storage.remove(record.id);
      throw error;
    }
    return record;
  }
  // #endregion
}

/**
 * Function digest
 *
 * @description
 * Hashes bytes with the Web Crypto API, available in Node and browsers alike.
 *
 * @param {Uint8Array} bytes - Bytes to hash.
 * @returns {Promise<string>} Lowercase hexadecimal SHA-256.
 */
async function digest(bytes: Uint8Array): Promise<string> {
  // The copy gives Web Crypto the plain ArrayBuffer view it requires (Buffer may sit on a shared pool).
  const hash: ArrayBuffer = await globalThis.crypto.subtle.digest('SHA-256', new Uint8Array(bytes));
  return [...new Uint8Array(hash)]
    .map((byte: number): string => byte.toString(16).padStart(2, '0'))
    .join('');
}

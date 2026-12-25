import type { TimelineEntry } from '@vfortin/content-domain';
import { MediaNotFoundError } from '@internal/content-application/lib/errors/application-error';
import type {
  MediaRecord,
  MediaRepository,
} from '@internal/content-application/lib/ports/content/content.ports';
import { assertImageCover } from '@internal/content-application/lib/use-cases/revise-article/revise-article.use-case';

/**
 * Function loadTimelineMedia
 *
 * @description
 * Loads the stored media of the entries' logos in one read, a logo shared by several entries once.
 *
 * @param {MediaRepository} media - Media rows.
 * @param {readonly TimelineEntry[]} entries - Entries to present.
 * @returns {Promise<MediaRecord[]>} Media found, in no particular order.
 */
export function loadTimelineMedia(
  media: MediaRepository,
  entries: readonly TimelineEntry[],
): Promise<MediaRecord[]> {
  return media.existing([
    ...new Set(entries.flatMap((entry: TimelineEntry): string[] => entry.mediaIds())),
  ]);
}

/**
 * Function assertTimelineLogo
 *
 * @description
 * Checks that the logo of an entry is a stored image. Inside a unit of work the row found stays locked
 * against a concurrent purge until commit (`MediaRepository.existing`).
 *
 * @param {MediaRepository} media - Media rows of the unit of work.
 * @param {TimelineEntry} entry - Entry about to be written.
 * @throws {MediaNotFoundError} When the logo is not a stored media.
 * @throws {CoverNotImageError} When the logo is a video, naming the field `logo`.
 * @returns {Promise<void>} Completes when the entry has no logo or a stored image.
 */
export async function assertTimelineLogo(
  media: MediaRepository,
  entry: TimelineEntry,
): Promise<void> {
  const { logo } = entry;
  if (logo === null) {
    return;
  }
  const records: MediaRecord[] = await media.existing([logo]);
  // The database matches a uuid whatever its case, and an identifier written otherwise is not the one stored.
  if (!records.some((record: MediaRecord): boolean => record.id === logo)) {
    throw new MediaNotFoundError([logo]);
  }
  assertImageCover(new Map([['logo', logo]]), records);
}

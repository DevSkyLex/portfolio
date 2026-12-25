import type { TimelineEntry, TimelineKind } from '@vfortin/content-domain';
import { NotFoundError } from '@internal/content-application/lib/errors/application-error';
import type {
  MediaRecord,
  MediaRepository,
  TimelineEntryRepository,
} from '@internal/content-application/lib/ports/content/content.ports';

/**
 * Interface AdminTimelineEntryView
 * @interface AdminTimelineEntryView
 *
 * @description
 * Entry read by the administrator with the stored media of its logo.
 */
export interface AdminTimelineEntryView {
  // #region Properties
  /**
   * Property entry
   * @readonly
   *
   * @description
   * Timeline entry aggregate.
   */
  readonly entry: TimelineEntry;

  /**
   * Property media
   * @readonly
   *
   * @description
   * Stored media of the logo: none or one.
   */
  readonly media: readonly MediaRecord[];
  // #endregion
}

/**
 * Function findTimelineEntry
 *
 * @description
 * Loads an entry of the supplied kind; an entry of the other kind is reported missing, so that a URL
 * of the experience list never edits an education entry.
 *
 * @param {TimelineEntryRepository} entries - Timeline entries.
 * @param {TimelineKind} kind - Kind named by the route.
 * @param {string} id - Entry identifier.
 * @throws {NotFoundError} When no entry of that kind has the identifier.
 * @returns {Promise<TimelineEntry>} Entry.
 */
export async function findTimelineEntry(
  entries: TimelineEntryRepository,
  kind: TimelineKind,
  id: string,
): Promise<TimelineEntry> {
  const entry: TimelineEntry | null = await entries.get(id);
  if (entry === null || entry.kind !== kind) {
    throw new NotFoundError('Timeline entry');
  }
  return entry;
}

/**
 * Class GetAdminTimelineEntry
 * @class GetAdminTimelineEntry
 *
 * @description
 * Loads one timeline entry and its media for the administration editor.
 */
export class GetAdminTimelineEntry {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Receives the entry and media repositories.
   *
   * @param {TimelineEntryRepository} entries - Timeline entries.
   * @param {MediaRepository} media - Media rows.
   */
  public constructor(
    private readonly entries: TimelineEntryRepository,
    private readonly media: MediaRepository,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method execute
   * @method execute
   *
   * @description
   * Returns the entry, or rejects with `NotFoundError` when it is absent or of the other kind.
   *
   * @param {TimelineKind} kind - Kind named by the route.
   * @param {string} id - Entry identifier.
   * @returns {Promise<AdminTimelineEntryView>} Entry and its media.
   */
  public async execute(kind: TimelineKind, id: string): Promise<AdminTimelineEntryView> {
    const entry: TimelineEntry = await findTimelineEntry(this.entries, kind, id);
    return { entry, media: await this.media.existing(entry.mediaIds()) };
  }
  // #endregion
}

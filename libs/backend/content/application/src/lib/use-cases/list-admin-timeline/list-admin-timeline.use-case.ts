import type { TimelineEntry, TimelineKind } from '@vfortin/content-domain';
import type {
  MediaRecord,
  MediaRepository,
  TimelineEntryRepository,
  TimelineListRepository,
} from '@internal/content-application/lib/ports/content/content.ports';
import { loadTimelineMedia } from '@internal/content-application/lib/use-cases/timeline-media/timeline-media';

/**
 * Interface AdminTimelineView
 * @interface AdminTimelineView
 *
 * @description
 * Entries of one kind in their editorial order, with their media and the list version a reorder must
 * quote.
 */
export interface AdminTimelineView {
  // #region Properties
  /**
   * Property kind
   * @readonly
   *
   * @description
   * Kind of the listed entries.
   */
  readonly kind: TimelineKind;

  /**
   * Property version
   * @readonly
   *
   * @description
   * List version (`If-Match` of a reorder).
   */
  readonly version: number;

  /**
   * Property entries
   * @readonly
   *
   * @description
   * Entries ordered by position.
   */
  readonly entries: readonly TimelineEntry[];

  /**
   * Property media
   * @readonly
   *
   * @description
   * Stored media of the entries' logos, each once and in no particular order.
   */
  readonly media: readonly MediaRecord[];
  // #endregion
}

/**
 * Class ListAdminTimeline
 * @class ListAdminTimeline
 *
 * @description
 * Lists the entries of one kind for the administration.
 */
export class ListAdminTimeline {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Receives the entry, list version and media repositories.
   *
   * @param {TimelineEntryRepository} entries - Timeline entries.
   * @param {TimelineListRepository} lists - List versions.
   * @param {MediaRepository} media - Media rows.
   */
  public constructor(
    private readonly entries: TimelineEntryRepository,
    private readonly lists: TimelineListRepository,
    private readonly media: MediaRepository,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method execute
   * @method execute
   *
   * @description
   * Reads the list version before the entries: a change in between leaves the client with an older
   * version, so its next reorder fails with a conflict instead of applying to a list it never saw. The
   * media of all entries are read at once.
   *
   * @param {TimelineKind} kind - Kind to list.
   * @returns {Promise<AdminTimelineView>} Version, ordered entries and their media.
   */
  public async execute(kind: TimelineKind): Promise<AdminTimelineView> {
    const version: number = await this.lists.version(kind);
    const entries: TimelineEntry[] = await this.entries.listByKind(kind);
    return { kind, version, entries, media: await loadTimelineMedia(this.media, entries) };
  }
  // #endregion
}

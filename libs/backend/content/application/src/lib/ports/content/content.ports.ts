import type {
  FaqEntry,
  LegalDocument,
  LegalDocumentKind,
  MaintenanceMode,
  Profile,
  Article,
  PublicationKind,
  SiteSettings,
  SkillGroup,
  TimelineEntry,
  TimelineKind,
} from '@vfortin/content-domain';

/**
 * Interface ContentRepository
 * @interface ContentRepository
 *
 * @description
 * Reads profile and collection data from persistence; adapters provide the implementation.
 */
export interface ContentRepository {
  // #region Methods
  /**
   * Method loadProfile
   * @method loadProfile
   *
   * @description
   * Loads the localized profile content.
   *
   * @returns {Promise<Profile>} Persisted profile.
   */
  loadProfile(): Promise<Profile>;

  /**
   * Method listArticles
   * @method listArticles
   *
   * @description
   * Loads all project aggregates, including drafts.
   *
   * @returns {Promise<Article[]>} Stored projects.
   */
  listArticles(): Promise<Article[]>;

  /**
   * Method listTimeline
   * @method listTimeline
   *
   * @description
   * Loads the complete education and experience timeline.
   *
   * @returns {Promise<TimelineEntry[]>} Stored timeline entries.
   */
  listTimeline(): Promise<TimelineEntry[]>;

  /**
   * Method listFaq
   * @method listFaq
   *
   * @description
   * Loads every FAQ entry, in no particular order.
   *
   * @returns {Promise<FaqEntry[]>} Stored FAQ entries.
   */
  listFaq(): Promise<FaqEntry[]>;

  /**
   * Method listSkillGroups
   * @method listSkillGroups
   *
   * @description
   * Loads all skill groups.
   *
   * @returns {Promise<SkillGroup[]>} Stored skill groups.
   */
  listSkillGroups(): Promise<SkillGroup[]>;

  /**
   * Method loadLegalDocuments
   * @method loadLegalDocuments
   *
   * @description
   * Loads the legal notice and the privacy policy; both exist once migration 0009 or the seed ran,
   * and the adapter rejects when one is missing rather than publishing an empty legal page.
   *
   * @returns {Promise<Readonly<Record<LegalDocumentKind, LegalDocument>>>} Documents by kind.
   */
  loadLegalDocuments(): Promise<Readonly<Record<LegalDocumentKind, LegalDocument>>>;

  /**
   * Method loadMedia
   * @method loadMedia
   *
   * @description
   * Loads the stored media among the supplied identifiers; unknown identifiers are skipped. Runs in
   * the read-only snapshot, so it takes no lock.
   *
   * @param {readonly string[]} ids - Media referenced by the published projects and the timeline.
   * @returns {Promise<MediaRecord[]>} Media found, in no particular order.
   */
  loadMedia(ids: readonly string[]): Promise<MediaRecord[]>;

  /**
   * Method currentRevision
   * @method currentRevision
   *
   * @description
   * Reads the revision number incremented whenever published content changes.
   *
   * @returns {Promise<number>} Current published-content revision.
   */
  currentRevision(): Promise<number>;

  /**
   * Method loadMaintenance
   * @method loadMaintenance
   *
   * @description
   * Reads the live maintenance setting, never a frozen publication batch: a switch applies to the
   * next public request. A setting never written reads as `MaintenanceMode.initial()`.
   *
   * @returns {Promise<MaintenanceMode>} Current maintenance setting.
   */
  loadMaintenance(): Promise<MaintenanceMode>;

  /**
   * Method loadSiteSettings
   * @method loadSiteSettings
   *
   * @description
   * Reads the settings of the public site, published content like the rest of the revision; without a
   * stored row, `SiteSettings.initial()`.
   *
   * @returns {Promise<SiteSettings>} Site settings.
   */
  loadSiteSettings(): Promise<SiteSettings>;
  // #endregion
}

/**
 * Interface ContentSnapshotReader
 * @interface ContentSnapshotReader
 *
 * @description
 * Provides a consistent read transaction for a published-content query.
 */
export interface ContentSnapshotReader {
  // #region Methods
  /**
   * Method read
   * @method read
   * @template T - Value produced by the read callback.
   *
   * @description
   * Executes the callback against one consistent repository snapshot.
   *
   * @param {(content: ContentRepository) => Promise<T>} work - Snapshot query to execute.
   * @returns {Promise<T>} Callback result after the read transaction completes.
   */
  read<T>(work: (content: ContentRepository) => Promise<T>): Promise<T>;
  // #endregion
}

/**
 * Interface ArticleRepository
 * @interface ArticleRepository
 *
 * @description
 * Provides project reads and optimistic-locking writes for administration use cases.
 */
export interface ArticleRepository {
  // #region Methods
  /**
   * Method list
   * @method list
   *
   * @description
   * Loads drafts and published entries, optionally restricted to one collection.
   *
   * @param {PublicationKind} kind - Collection filter, omitted to include both projects and articles.
   * @returns {Promise<Article[]>} Matching stored publications.
   */
  list(kind?: PublicationKind): Promise<Article[]>;

  /**
   * Method get
   * @method get
   *
   * @description
   * Loads one project by identifier.
   *
   * @param {string} id - Article identifier.
   * @returns {Promise<Article | null>} Aggregate, or `null` when the identifier is absent.
   */
  get(id: string): Promise<Article | null>;

  /**
   * Method save
   * @method save
   *
   * @description
   * Persists the aggregate only if its stored version matches the expected value.
   *
   * @param {Article} project - Aggregate to save.
   * @param {number} expectedVersion - Version observed before editing.
   * @returns {Promise<number>} New stored version.
   */
  save(project: Article, expectedVersion: number): Promise<number>;

  /**
   * Method insert
   * @method insert
   *
   * @description
   * Stores a new project at version 1; a slug already used fails with the store's unique violation.
   *
   * @param {Article} project - New aggregate.
   * @returns {Promise<void>} Completion after the insert.
   */
  insert(project: Article): Promise<void>;

  /**
   * Method delete
   * @method delete
   *
   * @description
   * Deletes the publication only if its stored version matches the expected value.
   *
   * @param {string} id - Article identifier.
   * @param {number} expectedVersion - Version observed before deleting.
   * @throws {VersionMismatchError} When the publication changed since then.
   * @returns {Promise<void>} Completion after the delete.
   */
  delete(id: string, expectedVersion: number): Promise<void>;

  /**
   * Method move
   * @method move
   *
   * @description
   * Writes the positions only: the versions do not change, so an open editor keeps its precondition.
   *
   * @param {readonly Article[]} projects - Aggregates already moved.
   * @returns {Promise<void>} Completion after the updates.
   */
  move(projects: readonly Article[]): Promise<void>;
  // #endregion
}

/**
 * Interface ArticleListRepository
 * @interface ArticleListRepository
 *
 * @description
 * Version of the list of projects and articles, the `If-Match` precondition of a reorder: creating,
 * copying, deleting and reordering publications increment it, editing or publishing one does not.
 */
export interface ArticleListRepository {
  // #region Methods
  /**
   * Method version
   * @method version
   *
   * @description
   * Reads the current list version (1 for a list never changed).
   *
   * @returns {Promise<number>} List version.
   */
  version(): Promise<number>;

  /**
   * Method bump
   * @method bump
   *
   * @description
   * Increments the list version, and with `expectedVersion` only if it still matches. Inside a unit
   * of work the list row stays locked until commit.
   *
   * @param {number | null} expectedVersion - Version read by the client, or `null` for no check.
   * @throws {VersionMismatchError} When the stored version differs from `expectedVersion`.
   * @returns {Promise<number>} New list version.
   */
  bump(expectedVersion: number | null): Promise<number>;
  // #endregion
}

/**
 * Interface SiteBuildRequestRepository
 * @interface SiteBuildRequestRepository
 *
 * @description
 * Persists site rebuild outbox requests and their lease, retry and delivery state.
 */
export interface SiteBuildRequestRepository {
  // #region Methods
  /**
   * Method request
   * @method request
   *
   * @description
   * Increments the published-content revision for live readers.
   *
   * @param {Date} now - Request creation time.
   * @returns {Promise<number>} New revision associated with the request.
   */
  request(now: Date): Promise<number>;

  /**
   * Method claimLatest
   * @method claimLatest
   *
   * @description
   * Claims the latest pending request, covering older requests; yields `null` when none is pending
   * or another dispatcher currently holds a lease.
   *
   * @param {Date} now - Current time used to test existing leases.
   * @param {Date} leaseUntil - Expiration for the new claim.
   * @returns {Promise<{ revision: number; attempts: number } | null>} Claimed revision and attempt
   * count, or `null` when no claim is available.
   */
  claimLatest(now: Date, leaseUntil: Date): Promise<{ revision: number; attempts: number } | null>;

  /**
   * Method markDispatched
   * @method markDispatched
   *
   * @description
   * Marks requests through the delivered revision as sent because newer content covers them.
   *
   * @param {number} revision - Highest revision included in the completed rebuild.
   * @param {Date} now - Dispatch completion time.
   * @returns {Promise<void>} Completion after all covered requests are marked sent.
   */
  markDispatched(revision: number, now: Date): Promise<void>;

  /**
   * Method markFailed
   * @method markFailed
   *
   * @description
   * Records delivery failure and the earliest time the request may be retried.
   *
   * @param {number} revision - Revision whose dispatch failed.
   * @param {string} reason - Failure detail retained for operations.
   * @param {Date} nextAttemptAt - Scheduled retry time.
   * @returns {Promise<void>} Completion after the failed request is recorded.
   */
  markFailed(revision: number, reason: string, nextAttemptAt: Date): Promise<void>;
  // #endregion
}

/**
 * Interface ContentRepositories
 * @interface ContentRepositories
 *
 * @description
 * Article and content-revision repositories exposed inside one content write transaction.
 */
export interface ContentRepositories {
  // #region Properties
  /**
   * Property projects
   * @readonly
   *
   * @description
   * Optimistic-locking repository for project aggregates.
   */
  readonly projects: ArticleRepository;

  /**
   * Property lists
   * @readonly
   *
   * @description
   * Version of the list of publications.
   */
  readonly lists: ArticleListRepository;

  /**
   * Property buildRequests
   * @readonly
   *
   * @description
   * Content revision incremented with public project changes.
   */
  readonly buildRequests: SiteBuildRequestRepository;

  /**
   * Property media
   * @readonly
   *
   * @description
   * Media rows checked and relinked or unlinked with the project they belong to.
   */
  readonly media: MediaRepository;
  // #endregion
}

/**
 * Interface ContentUnitOfWork
 * @interface ContentUnitOfWork
 *
 * @description
 * Coordinates atomic project and revision writes for content commands.
 */
export interface ContentUnitOfWork {
  // #region Methods
  /**
   * Method run
   * @method run
   * @template T - Result produced by the transaction callback.
   *
   * @description
   * Executes the callback in a transaction so all writes made through its repositories commit
   * together or roll back together.
   *
   * @param {(repositories: ContentRepositories) => Promise<T>} work - Transaction operation.
   * @returns {Promise<T>} Callback result after commit.
   */
  run<T>(work: (repositories: ContentRepositories) => Promise<T>): Promise<T>;
  // #endregion
}

/**
 * Interface TimelineEntryRepository
 * @interface TimelineEntryRepository
 *
 * @description
 * Timeline entry reads and writes for the administration. Content writes are guarded by the entry's
 * version; positions are written apart from the content, so a move never conflicts with an edit.
 */
export interface TimelineEntryRepository {
  // #region Methods
  /**
   * Method listByKind
   * @method listByKind
   *
   * @description
   * Loads the entries of one kind ordered by position, then identifier.
   *
   * @param {TimelineKind} kind - Kind to list.
   * @returns {Promise<TimelineEntry[]>} Entries of the kind.
   */
  listByKind(kind: TimelineKind): Promise<TimelineEntry[]>;

  /**
   * Method get
   * @method get
   *
   * @description
   * Loads one entry by identifier.
   *
   * @param {string} id - Entry identifier.
   * @returns {Promise<TimelineEntry | null>} Entry, or `null` when absent.
   */
  get(id: string): Promise<TimelineEntry | null>;

  /**
   * Method insert
   * @method insert
   *
   * @description
   * Inserts a new entry with its version and position.
   *
   * @param {TimelineEntry} entry - Entry to insert.
   * @returns {Promise<void>} Completion after the insert.
   */
  insert(entry: TimelineEntry): Promise<void>;

  /**
   * Method save
   * @method save
   *
   * @description
   * Writes the content of an entry (never its kind or position) and increments its version, only if
   * the stored version is still the expected one.
   *
   * @param {TimelineEntry} entry - Entry to save.
   * @param {number} expectedVersion - Version read before editing.
   * @throws {VersionMismatchError} When the stored version differs.
   * @returns {Promise<number>} New stored version.
   */
  save(entry: TimelineEntry, expectedVersion: number): Promise<number>;

  /**
   * Method delete
   * @method delete
   *
   * @description
   * Deletes an entry only if its stored version is still the expected one.
   *
   * @param {string} id - Entry identifier.
   * @param {number} expectedVersion - Version read before deleting.
   * @throws {VersionMismatchError} When no row has that identifier and version.
   * @returns {Promise<void>} Completion after the delete.
   */
  delete(id: string, expectedVersion: number): Promise<void>;

  /**
   * Method move
   * @method move
   *
   * @description
   * Writes the positions of the supplied entries, leaving their content and version untouched.
   *
   * @param {readonly TimelineEntry[]} entries - Entries whose position changed.
   * @returns {Promise<void>} Completion after the updates.
   */
  move(entries: readonly TimelineEntry[]): Promise<void>;
  // #endregion
}

/**
 * Interface TimelineListRepository
 * @interface TimelineListRepository
 *
 * @description
 * Version of each kind's list, the `If-Match` precondition of a reorder: creating, deleting and
 * reordering entries increment it, editing an entry's content does not.
 */
export interface TimelineListRepository {
  // #region Methods
  /**
   * Method version
   * @method version
   *
   * @description
   * Reads the current version of a kind's list (1 for a list never changed).
   *
   * @param {TimelineKind} kind - Kind of the list.
   * @returns {Promise<number>} List version.
   */
  version(kind: TimelineKind): Promise<number>;

  /**
   * Method bump
   * @method bump
   *
   * @description
   * Increments a kind's list version, and with `expectedVersion` only if it still matches. Inside a
   * unit of work the list row stays locked until commit, which serializes the creations, deletions and
   * moves of that kind (positions are computed after this call).
   *
   * @param {TimelineKind} kind - Kind of the list.
   * @param {number | null} expectedVersion - Version read by the client, or `null` for no check.
   * @throws {VersionMismatchError} When the stored version differs from `expectedVersion`.
   * @returns {Promise<number>} New list version.
   */
  bump(kind: TimelineKind, expectedVersion: number | null): Promise<number>;
  // #endregion
}

/**
 * Interface TimelineRepositories
 * @interface TimelineRepositories
 *
 * @description
 * Timeline, list version, media and content revision repositories exposed inside one write
 * transaction.
 */
export interface TimelineRepositories {
  // #region Properties
  /**
   * Property entries
   * @readonly
   *
   * @description
   * Timeline entries.
   */
  readonly entries: TimelineEntryRepository;

  /**
   * Property lists
   * @readonly
   *
   * @description
   * List versions per kind.
   */
  readonly lists: TimelineListRepository;

  /**
   * Property buildRequests
   * @readonly
   *
   * @description
   * Content revision incremented with every public timeline change.
   */
  readonly buildRequests: SiteBuildRequestRepository;

  /**
   * Property media
   * @readonly
   *
   * @description
   * Media rows checked and relinked or unlinked with the entry whose logo they are.
   */
  readonly media: MediaRepository;
  // #endregion
}

/**
 * Interface TimelineUnitOfWork
 * @interface TimelineUnitOfWork
 *
 * @description
 * Runs a timeline change and its revision increment atomically.
 */
export interface TimelineUnitOfWork {
  // #region Methods
  /**
   * Method run
   * @method run
   * @template T - Result produced by the transaction callback.
   *
   * @description
   * Executes the callback in a transaction: every write made through its repositories commits or
   * rolls back together.
   *
   * @param {(repositories: TimelineRepositories) => Promise<T>} work - Transaction operation.
   * @returns {Promise<T>} Callback result after commit.
   */
  run<T>(work: (repositories: TimelineRepositories) => Promise<T>): Promise<T>;
  // #endregion
}

/**
 * Interface FaqEntryRepository
 * @interface FaqEntryRepository
 *
 * @description
 * FAQ entry reads and writes for the administration. Content writes are guarded by the entry's
 * version; positions are written apart from the content, so a move never conflicts with an edit.
 */
export interface FaqEntryRepository {
  // #region Methods
  /**
   * Method list
   * @method list
   *
   * @description
   * Loads every entry ordered by position, then identifier.
   *
   * @returns {Promise<FaqEntry[]>} Entries.
   */
  list(): Promise<FaqEntry[]>;

  /**
   * Method get
   * @method get
   *
   * @description
   * Loads one entry by identifier.
   *
   * @param {string} id - Entry identifier.
   * @returns {Promise<FaqEntry | null>} Entry, or `null` when absent.
   */
  get(id: string): Promise<FaqEntry | null>;

  /**
   * Method insert
   * @method insert
   *
   * @description
   * Inserts a new entry with its version and position.
   *
   * @param {FaqEntry} entry - Entry to insert.
   * @returns {Promise<void>} Completion after the insert.
   */
  insert(entry: FaqEntry): Promise<void>;

  /**
   * Method save
   * @method save
   *
   * @description
   * Writes the content of an entry (never its position) and increments its version, only if the
   * stored version is still the expected one.
   *
   * @param {FaqEntry} entry - Entry to save.
   * @param {number} expectedVersion - Version read before editing.
   * @throws {VersionMismatchError} When the stored version differs.
   * @returns {Promise<number>} New stored version.
   */
  save(entry: FaqEntry, expectedVersion: number): Promise<number>;

  /**
   * Method delete
   * @method delete
   *
   * @description
   * Deletes an entry only if its stored version is still the expected one.
   *
   * @param {string} id - Entry identifier.
   * @param {number} expectedVersion - Version read before deleting.
   * @throws {VersionMismatchError} When no row has that identifier and version.
   * @returns {Promise<void>} Completion after the delete.
   */
  delete(id: string, expectedVersion: number): Promise<void>;

  /**
   * Method move
   * @method move
   *
   * @description
   * Writes the positions of the supplied entries, leaving their content and version untouched.
   *
   * @param {readonly FaqEntry[]} entries - Entries whose position changed.
   * @returns {Promise<void>} Completion after the updates.
   */
  move(entries: readonly FaqEntry[]): Promise<void>;
  // #endregion
}

/**
 * Interface FaqListRepository
 * @interface FaqListRepository
 *
 * @description
 * Version of the FAQ list, the `If-Match` precondition of a reorder: creating, deleting and
 * reordering entries increment it, editing an entry's content does not.
 */
export interface FaqListRepository {
  // #region Methods
  /**
   * Method version
   * @method version
   *
   * @description
   * Reads the current list version (1 for a list never changed).
   *
   * @returns {Promise<number>} List version.
   */
  version(): Promise<number>;

  /**
   * Method bump
   * @method bump
   *
   * @description
   * Increments the list version, and with `expectedVersion` only if it still matches. Inside a unit
   * of work the list row stays locked until commit, which serializes creations, deletions and moves
   * (positions are computed after this call).
   *
   * @param {number | null} expectedVersion - Version read by the client, or `null` for no check.
   * @throws {VersionMismatchError} When the stored version differs from `expectedVersion`.
   * @returns {Promise<number>} New list version.
   */
  bump(expectedVersion: number | null): Promise<number>;
  // #endregion
}

/**
 * Interface FaqRepositories
 * @interface FaqRepositories
 *
 * @description
 * FAQ entry, list version and content revision repositories exposed inside one write transaction.
 */
export interface FaqRepositories {
  // #region Properties
  /**
   * Property entries
   * @readonly
   *
   * @description
   * FAQ entries.
   */
  readonly entries: FaqEntryRepository;

  /**
   * Property lists
   * @readonly
   *
   * @description
   * List version.
   */
  readonly lists: FaqListRepository;

  /**
   * Property buildRequests
   * @readonly
   *
   * @description
   * Content revision incremented with every public FAQ change.
   */
  readonly buildRequests: SiteBuildRequestRepository;
  // #endregion
}

/**
 * Interface FaqUnitOfWork
 * @interface FaqUnitOfWork
 *
 * @description
 * Runs a FAQ change and its revision increment atomically.
 */
export interface FaqUnitOfWork {
  // #region Methods
  /**
   * Method run
   * @method run
   * @template T - Result produced by the transaction callback.
   *
   * @description
   * Executes the callback in a transaction: every write made through its repositories commits or
   * rolls back together.
   *
   * @param {(repositories: FaqRepositories) => Promise<T>} work - Transaction operation.
   * @returns {Promise<T>} Callback result after commit.
   */
  run<T>(work: (repositories: FaqRepositories) => Promise<T>): Promise<T>;
  // #endregion
}

/**
 * Interface MaintenanceRepository
 * @interface MaintenanceRepository
 *
 * @description
 * Singleton maintenance setting reads and optimistic-locking writes for the administration; it is
 * outside the content revision, so a write needs no unit of work.
 */
export interface MaintenanceRepository {
  // #region Methods
  /**
   * Method load
   * @method load
   *
   * @description
   * Loads the setting; a setting never written reads as `MaintenanceMode.initial()` (version 1).
   *
   * @returns {Promise<MaintenanceMode>} Stored setting with its version.
   */
  load(): Promise<MaintenanceMode>;

  /**
   * Method save
   * @method save
   *
   * @description
   * Writes the switch and the message and increments the version, only if the stored version is
   * still the expected one (a missing row counting as version 1).
   *
   * @param {MaintenanceMode} mode - Revised setting.
   * @param {number} expectedVersion - Version read before editing.
   * @throws {VersionMismatchError} When the stored version differs.
   * @returns {Promise<number>} New stored version.
   */
  save(mode: MaintenanceMode, expectedVersion: number): Promise<number>;
  // #endregion
}

/**
 * Interface SiteSettingsRepository
 * @interface SiteSettingsRepository
 *
 * @description
 * Persists the singleton settings of the public site with optimistic locking.
 */
export interface SiteSettingsRepository {
  // #region Methods
  /**
   * Method load
   * @method load
   *
   * @description
   * Loads the settings; never written, they are the default ones at version 1.
   *
   * @returns {Promise<SiteSettings>} Stored or default settings.
   */
  load(): Promise<SiteSettings>;

  /**
   * Method save
   * @method save
   *
   * @description
   * Writes the settings if the stored version (1 without a row) is `expectedVersion`; otherwise
   * rejects with `VersionMismatchError`.
   *
   * @param {SiteSettings} settings - Revised settings.
   * @param {number} expectedVersion - Version the caller read.
   * @returns {Promise<number>} New version.
   */
  save(settings: SiteSettings, expectedVersion: number): Promise<number>;
  // #endregion
}

/**
 * Interface SiteSettingsRepositories
 * @interface SiteSettingsRepositories
 *
 * @description
 * Repositories bound to one site settings transaction.
 */
export interface SiteSettingsRepositories {
  // #region Properties
  /**
   * Property settings
   * @readonly
   *
   * @description
   * Site settings of the transaction.
   */
  readonly settings: SiteSettingsRepository;

  /**
   * Property media
   * @readonly
   *
   * @description
   * Media rows of the transaction, for the social image.
   */
  readonly media: MediaRepository;

  /**
   * Property buildRequests
   * @readonly
   *
   * @description
   * Content revision written with the settings.
   */
  readonly buildRequests: SiteBuildRequestRepository;
  // #endregion
}

/**
 * Interface SiteSettingsUnitOfWork
 * @interface SiteSettingsUnitOfWork
 *
 * @description
 * Runs a site settings change and its content revision atomically.
 */
export interface SiteSettingsUnitOfWork {
  // #region Methods
  /**
   * Method run
   * @method run
   * @template T - Callback result.
   *
   * @description
   * Runs the callback with transaction-bound repositories and rolls everything back if it rejects.
   *
   * @param {(repositories: SiteSettingsRepositories) => Promise<T>} work - Transaction operation.
   * @returns {Promise<T>} Callback result.
   */
  run<T>(work: (repositories: SiteSettingsRepositories) => Promise<T>): Promise<T>;
  // #endregion
}

/**
 * Interface SkillGroupList
 * @interface SkillGroupList
 *
 * @description
 * Skill groups in their order with the version of the list, which is edited as one document.
 */
export interface SkillGroupList {
  // #region Properties
  /**
   * Property groups
   * @readonly
   *
   * @description
   * Groups ordered by position.
   */
  readonly groups: readonly SkillGroup[];

  /**
   * Property version
   * @readonly
   *
   * @description
   * List version, starting at 1.
   */
  readonly version: number;
  // #endregion
}

/**
 * Interface SkillGroupRepository
 * @interface SkillGroupRepository
 *
 * @description
 * Persists the skill groups as one versioned list.
 */
export interface SkillGroupRepository {
  // #region Methods
  /**
   * Method load
   * @method load
   *
   * @description
   * Reads the version before the groups: a change in between leaves the caller with an older version,
   * so that its next write conflicts instead of applying to a list it never saw.
   *
   * @returns {Promise<SkillGroupList>} Ordered groups and version.
   */
  load(): Promise<SkillGroupList>;

  /**
   * Method replace
   * @method replace
   *
   * @description
   * Replaces every group if the list still has `expectedVersion`; otherwise rejects with
   * `VersionMismatchError`.
   *
   * @param {readonly SkillGroup[]} groups - Complete list.
   * @param {number} expectedVersion - Version the caller read.
   * @returns {Promise<number>} New list version.
   */
  replace(groups: readonly SkillGroup[], expectedVersion: number): Promise<number>;
  // #endregion
}

/**
 * Interface SkillsRepositories
 * @interface SkillsRepositories
 *
 * @description
 * Repositories bound to one skill group transaction.
 */
export interface SkillsRepositories {
  // #region Properties
  /**
   * Property skills
   * @readonly
   *
   * @description
   * Skill groups of the transaction.
   */
  readonly skills: SkillGroupRepository;

  /**
   * Property buildRequests
   * @readonly
   *
   * @description
   * Content revision written with the groups.
   */
  readonly buildRequests: SiteBuildRequestRepository;
  // #endregion
}

/**
 * Interface SkillsUnitOfWork
 * @interface SkillsUnitOfWork
 *
 * @description
 * Runs a skill group change and its content revision atomically.
 */
export interface SkillsUnitOfWork {
  // #region Methods
  /**
   * Method run
   * @method run
   * @template T - Callback result.
   *
   * @description
   * Runs the callback with transaction-bound repositories and rolls everything back if it rejects.
   *
   * @param {(repositories: SkillsRepositories) => Promise<T>} work - Transaction operation.
   * @returns {Promise<T>} Callback result.
   */
  run<T>(work: (repositories: SkillsRepositories) => Promise<T>): Promise<T>;
  // #endregion
}

/**
 * Interface ProfileRepository
 * @interface ProfileRepository
 *
 * @description
 * Singleton profile (« Informations ») reads and optimistic-locking writes for the administration.
 */
export interface ProfileRepository {
  // #region Methods
  /**
   * Method load
   * @method load
   *
   * @description
   * Loads the profile; the adapter rejects when the seed never ran.
   *
   * @returns {Promise<Profile>} Stored profile with its version.
   */
  load(): Promise<Profile>;

  /**
   * Method save
   * @method save
   *
   * @description
   * Writes the texts, facts and links and increments the version, only if the stored version is still
   * the expected one.
   *
   * @param {Profile} profile - Revised profile.
   * @param {number} expectedVersion - Version read before editing.
   * @throws {VersionMismatchError} When the stored version differs.
   * @returns {Promise<number>} New stored version.
   */
  save(profile: Profile, expectedVersion: number): Promise<number>;
  // #endregion
}

/**
 * Interface LegalDocumentRepository
 * @interface LegalDocumentRepository
 *
 * @description
 * Legal notice and privacy policy reads and optimistic-locking writes for the administration.
 */
export interface LegalDocumentRepository {
  // #region Methods
  /**
   * Method get
   * @method get
   *
   * @description
   * Loads one legal document.
   *
   * @param {LegalDocumentKind} kind - Document to load.
   * @returns {Promise<LegalDocument | null>} Document, or `null` when absent.
   */
  get(kind: LegalDocumentKind): Promise<LegalDocument | null>;

  /**
   * Method save
   * @method save
   *
   * @description
   * Writes the body and the last save time and increments the version, only if the stored version is
   * still the expected one.
   *
   * @param {LegalDocument} document - Revised document.
   * @param {number} expectedVersion - Version read before editing.
   * @throws {VersionMismatchError} When no row has that kind and version.
   * @returns {Promise<number>} New stored version.
   */
  save(document: LegalDocument, expectedVersion: number): Promise<number>;
  // #endregion
}

/**
 * Interface SiteTextsRepositories
 * @interface SiteTextsRepositories
 *
 * @description
 * Profile, legal document and content revision repositories exposed inside one write transaction.
 */
export interface SiteTextsRepositories {
  // #region Properties
  /**
   * Property profiles
   * @readonly
   *
   * @description
   * Singleton profile.
   */
  readonly profiles: ProfileRepository;

  /**
   * Property legalDocuments
   * @readonly
   *
   * @description
   * Legal notice and privacy policy.
   */
  readonly legalDocuments: LegalDocumentRepository;

  /**
   * Property buildRequests
   * @readonly
   *
   * @description
   * Content revision incremented with every public text change.
   */
  readonly buildRequests: SiteBuildRequestRepository;
  // #endregion
}

/**
 * Interface SiteTextsUnitOfWork
 * @interface SiteTextsUnitOfWork
 *
 * @description
 * Runs a profile or legal document change and its revision increment atomically.
 */
export interface SiteTextsUnitOfWork {
  // #region Methods
  /**
   * Method run
   * @method run
   * @template T - Result produced by the transaction callback.
   *
   * @description
   * Executes the callback in a transaction: every write made through its repositories commits or
   * rolls back together.
   *
   * @param {(repositories: SiteTextsRepositories) => Promise<T>} work - Transaction operation.
   * @returns {Promise<T>} Callback result after commit.
   */
  run<T>(work: (repositories: SiteTextsRepositories) => Promise<T>): Promise<T>;
  // #endregion
}

/**
 * Interface SiteBuildDispatcher
 * @interface SiteBuildDispatcher
 *
 * @description
 * Port for triggering the static-site rebuild workflow.
 */
export interface SiteBuildDispatcher {
  // #region Methods
  /**
   * Method dispatch
   * @method dispatch
   *
   * @description
   * Starts a rebuild containing the requested content revision; transport failures reject the
   * returned promise for the outbox worker to schedule a retry.
   *
   * @param {number} revision - Published-content revision to build.
   * @returns {Promise<void>} Completion when the workflow trigger is accepted.
   */
  dispatch(revision: number): Promise<void>;
  // #endregion
}

/**
 * Interface Clock
 * @interface Clock
 *
 * @description
 * Supplies current time to use cases so scheduling behavior can be controlled in tests.
 */
export interface Clock {
  // #region Methods
  /**
   * Method now
   * @method now
   *
   * @description
   * Returns the current time from the configured source.
   *
   * @returns {Date} Current timestamp.
   */
  now(): Date;
  // #endregion
}

/**
 * Interface IdGenerator
 * @interface IdGenerator
 *
 * @description
 * Supplies identifiers without binding application use cases to a generation library.
 */
export interface IdGenerator {
  // #region Methods
  /**
   * Method next
   * @method next
   *
   * @description
   * Generates a fresh random UUID; media file names derive from it, so it must not be guessable.
   *
   * @returns {string} Generated identifier.
   */
  next(): string;
  // #endregion
}

/**
 * Interface MediaRecord
 * @interface MediaRecord
 *
 * @description
 * Stored row of an uploaded media (D40): the files of an image are `<id>.webp` and, with `hasSmall`,
 * `<id>-960.webp`, the one of a video `<id>.mp4` and the one of a document `<id>.pdf`.
 */
export interface MediaRecord {
  // #region Properties
  /**
   * Property kind
   * @readonly
   *
   * @description
   * `image` (WebP renditions), `video` (the uploaded MP4, D57) or `document` (the uploaded PDF, D62);
   * only an image can be a cover, and only a document a CV.
   */
  readonly kind: MediaKind;

  /**
   * Property id
   * @readonly
   *
   * @description
   * Random UUID naming the files.
   */
  readonly id: string;

  /**
   * Property width
   * @readonly
   *
   * @description
   * Width in pixels of the full WebP, after orientation; 0 for a document.
   */
  readonly width: number;

  /**
   * Property height
   * @readonly
   *
   * @description
   * Height in pixels of the full WebP, after orientation; 0 for a document.
   */
  readonly height: number;

  /**
   * Property bytes
   * @readonly
   *
   * @description
   * Size in bytes of the full WebP, of the MP4 of a video or of the PDF of a document.
   */
  readonly bytes: number;

  /**
   * Property sha256
   * @readonly
   *
   * @description
   * Hexadecimal SHA-256 of the uploaded bytes; unique, so the same upload twice yields one media.
   */
  readonly sha256: string;

  /**
   * Property hasSmall
   * @readonly
   *
   * @description
   * Whether the 960 px rendition exists (only for images wider than 960 px).
   */
  readonly hasSmall: boolean;

  /**
   * Property createdAt
   * @readonly
   *
   * @description
   * Upload time.
   */
  readonly createdAt: Date;

  /**
   * Property unlinkedAt
   * @readonly
   *
   * @description
   * Time the media stopped being referenced, or its upload time until a project or a
   * timeline entry saves a reference to it; `null` while referenced. The purge counts its grace period from this time.
   */
  readonly unlinkedAt: Date | null;
  // #endregion
}

/**
 * Type MediaKind
 * @type MediaKind
 *
 * @description
 * What a media holds: a re-encoded image, an MP4 video (D57) or a PDF document (D62), both stored as
 * sent.
 */
export type MediaKind = 'image' | 'video' | 'document';

/**
 * Interface ProbedVideo
 * @interface ProbedVideo
 *
 * @description
 * Display size read from the header of an MP4 video, rotation applied.
 */
export interface ProbedVideo {
  // #region Properties
  /**
   * Property width
   * @readonly
   *
   * @description
   * Display width in pixels.
   */
  readonly width: number;

  /**
   * Property height
   * @readonly
   *
   * @description
   * Display height in pixels.
   */
  readonly height: number;
  // #endregion
}

/**
 * Interface VideoProbe
 * @interface VideoProbe
 *
 * @description
 * Recognizes an uploaded MP4 video and reads its display size without decoding it (D57).
 */
export interface VideoProbe {
  // #region Methods
  /**
   * Method probe
   * @method probe
   *
   * @description
   * Tells whether the bytes are an MP4 video (ISO base media with a video track); still images in
   * the same container (AVIF, HEIF) are not videos.
   *
   * @param {Uint8Array} bytes - Uploaded bytes.
   * @throws {UnsupportedMediaError} When the bytes are an MP4 without a readable video track.
   * @returns {ProbedVideo | null} Display size, or `null` when the bytes are not an MP4 video.
   */
  probe(bytes: Uint8Array): ProbedVideo | null;
  // #endregion
}

/**
 * Interface MediaUploadLimits
 * @interface MediaUploadLimits
 *
 * @description
 * Largest accepted upload per kind of media, in bytes; the HTTP layer accepts the largest one.
 */
export interface MediaUploadLimits {
  // #region Properties
  /**
   * Property imageBytes
   * @readonly
   *
   * @description
   * Largest image.
   */
  readonly imageBytes: number;

  /**
   * Property videoBytes
   * @readonly
   *
   * @description
   * Largest MP4 video.
   */
  readonly videoBytes: number;

  /**
   * Property documentBytes
   * @readonly
   *
   * @description
   * Largest PDF document.
   */
  readonly documentBytes: number;
  // #endregion
}

/**
 * Interface MediaRepository
 * @interface MediaRepository
 *
 * @description
 * Persists media rows. References live in the projects (cover and documents) and in the logo of the
 * timeline entries rather than in a join table, so the reference checks of `stale` and `delete` read
 * those columns. They alone decide a purge: `markUnlinked` only starts the grace period, whatever else
 * still references the media.
 */
export interface MediaRepository {
  // #region Methods
  /**
   * Method insert
   * @method insert
   *
   * @description
   * Inserts a media row; rejects when its id or SHA-256 already exists.
   *
   * @param {MediaRecord} record - Row to insert.
   * @returns {Promise<void>} Completion after the insert.
   */
  insert(record: MediaRecord): Promise<void>;

  /**
   * Method findBySha256
   * @method findBySha256
   *
   * @description
   * Finds the media uploaded with the same bytes.
   *
   * @param {string} sha256 - Hexadecimal SHA-256 of the uploaded bytes.
   * @returns {Promise<MediaRecord | null>} Existing media, or `null`.
   */
  findBySha256(sha256: string): Promise<MediaRecord | null>;

  /**
   * Method existing
   * @method existing
   *
   * @description
   * Loads the stored media among the supplied identifiers. Inside a unit of work the rows found stay
   * locked against deletion (`FOR SHARE`) until it commits, so a concurrent purge cannot remove a
   * media a revision is about to reference.
   *
   * @param {readonly string[]} ids - Media identifiers to look up.
   * @returns {Promise<MediaRecord[]>} Media found, in no particular order.
   */
  existing(ids: readonly string[]): Promise<MediaRecord[]>;

  /**
   * Method markUnlinked
   * @method markUnlinked
   *
   * @description
   * Starts the purge grace period of media a project or a timeline entry no longer references.
   *
   * @param {readonly string[]} ids - Media removed from a project or a timeline entry.
   * @param {Date} at - Time the reference was removed.
   * @returns {Promise<void>} Completion after the update.
   */
  markUnlinked(ids: readonly string[], at: Date): Promise<void>;

  /**
   * Method relink
   * @method relink
   *
   * @description
   * Clears the grace period of media a project or a timeline entry references again.
   *
   * @param {readonly string[]} ids - Media added to a project or a timeline entry.
   * @returns {Promise<void>} Completion after the update.
   */
  relink(ids: readonly string[]): Promise<void>;

  /**
   * Method stale
   * @method stale
   *
   * @description
   * Lists the media unlinked before the supplied time that no project and no timeline entry references
   * any more.
   *
   * @param {Date} before - End of the grace period.
   * @returns {Promise<MediaRecord[]>} Purge candidates.
   */
  stale(before: Date): Promise<MediaRecord[]>;

  /**
   * Method delete
   * @method delete
   *
   * @description
   * Deletes a media row only if it is still stale (unlinked before `before` and unreferenced), so a
   * revision committed since `stale` keeps it.
   *
   * @param {string} id - Media to delete.
   * @param {Date} before - End of the grace period.
   * @returns {Promise<boolean>} Whether the row was deleted.
   */
  delete(id: string, before: Date): Promise<boolean>;
  // #endregion
}

/**
 * Interface ProcessedImage
 * @interface ProcessedImage
 *
 * @description
 * Image re-encoded to WebP without metadata, at most 2400 px wide, with its 960 px rendition.
 */
export interface ProcessedImage {
  // #region Properties
  /**
   * Property full
   * @readonly
   *
   * @description
   * Full-size WebP bytes.
   */
  readonly full: Uint8Array;

  /**
   * Property small
   * @readonly
   *
   * @description
   * 960 px wide WebP bytes, or `null` when the full image is not wider than 960 px.
   */
  readonly small: Uint8Array | null;

  /**
   * Property width
   * @readonly
   *
   * @description
   * Width in pixels of the full WebP.
   */
  readonly width: number;

  /**
   * Property height
   * @readonly
   *
   * @description
   * Height in pixels of the full WebP.
   */
  readonly height: number;
  // #endregion
}

/**
 * Interface ImageProcessor
 * @interface ImageProcessor
 *
 * @description
 * Decodes an uploaded image and re-encodes it (D40): uploaded bytes never reach the disk as sent.
 */
export interface ImageProcessor {
  // #region Methods
  /**
   * Method process
   * @method process
   *
   * @description
   * Re-encodes JPEG, PNG, WebP, AVIF or GIF bytes (first frame only), applying the EXIF orientation.
   *
   * @param {Uint8Array} bytes - Uploaded bytes.
   * @throws {UnsupportedMediaError} When the bytes are not an accepted image or exceed the pixel limit.
   * @returns {Promise<ProcessedImage>} Re-encoded image.
   */
  process(bytes: Uint8Array): Promise<ProcessedImage>;
  // #endregion
}

/**
 * Interface MediaFiles
 * @interface MediaFiles
 *
 * @description
 * Files of one media: WebP renditions of an image, the MP4 of a video or the PDF of a document.
 */
export interface MediaFiles {
  // #region Properties
  /**
   * Property kind
   * @readonly
   *
   * @description
   * Kind of media, which decides the file extension.
   */
  readonly kind: MediaKind;

  /**
   * Property full
   * @readonly
   *
   * @description
   * Full-size WebP stored as `<id>.webp`, video stored as `<id>.mp4` or document stored as `<id>.pdf`.
   */
  readonly full: Uint8Array;

  /**
   * Property small
   * @readonly
   *
   * @description
   * 960 px rendition stored as `<id>-960.webp`, or `null`.
   */
  readonly small: Uint8Array | null;
  // #endregion
}

/**
 * Interface RemoteImageSource
 * @interface RemoteImageSource
 *
 * @description
 * Downloads an image a client designates by URL (MCP `upload_media`, D54), without letting the URL
 * reach the server's own network.
 */
export interface RemoteImageSource {
  // #region Methods
  /**
   * Method fetch
   * @method fetch
   *
   * @description
   * Downloads the bytes behind the URL.
   *
   * @param {string} url - Absolute `https` URL.
   * @returns {Promise<Uint8Array>} The body; rejects with a short reason on a refused URL or address,
   * a status other than 200, too many redirects, an oversized body or the deadline.
   */
  fetch(url: string): Promise<Uint8Array>;
  // #endregion
}

/**
 * Interface MediaStorage
 * @interface MediaStorage
 *
 * @description
 * Stores the files of a media under names derived from its id.
 */
export interface MediaStorage {
  // #region Methods
  /**
   * Method put
   * @method put
   *
   * @description
   * Writes the files of a media; each one appears complete or not at all (temporary file, then
   * rename), and a failure removes what was written before rejecting.
   *
   * @param {string} id - Media identifier.
   * @param {MediaFiles} files - WebP bytes to write.
   * @returns {Promise<void>} Completion once every file is in place.
   */
  put(id: string, files: MediaFiles): Promise<void>;

  /**
   * Method remove
   * @method remove
   *
   * @description
   * Removes the files of a media; absent files are ignored.
   *
   * @param {string} id - Media identifier.
   * @returns {Promise<void>} Completion after removal.
   */
  remove(id: string): Promise<void>;
  // #endregion
}

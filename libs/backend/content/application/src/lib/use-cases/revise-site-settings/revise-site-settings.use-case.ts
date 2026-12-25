import {
  LOCALES,
  SiteSettings,
  type Locale,
  type SiteSettingsDraft,
  type SiteSettingsRevision,
} from '@vfortin/content-domain';
import {
  CvNotDocumentError,
  MediaNotFoundError,
} from '@internal/content-application/lib/errors/application-error';
import type {
  Clock,
  MediaRecord,
  MediaRepository,
  SiteSettingsRepositories,
  SiteSettingsUnitOfWork,
} from '@internal/content-application/lib/ports/content/content.ports';
import type { AdminSiteSettingsView } from '@internal/content-application/lib/use-cases/get-admin-site-settings/get-admin-site-settings.use-case';
import { assertImageCover } from '@internal/content-application/lib/use-cases/revise-article/revise-article.use-case';

/**
 * Interface SiteSettingsChangeResult
 * @interface SiteSettingsChangeResult
 *
 * @description
 * Revised settings with the content revision that publishes them.
 */
export interface SiteSettingsChangeResult extends AdminSiteSettingsView {
  // #region Properties
  /**
   * Property revision
   * @readonly
   *
   * @description
   * Public content revision requested by the change.
   */
  readonly revision: number;
  // #endregion
}

/**
 * Function settingsMedia
 *
 * @description
 * Loads the media of the settings and checks that they are stored, with an image for the social cards
 * and a document for each CV. Inside a unit of work the rows found stay locked against a concurrent
 * purge until commit (`MediaRepository.existing`).
 *
 * @param {MediaRepository} media - Media rows of the unit of work.
 * @param {SiteSettings} settings - Settings about to be saved.
 * @throws {MediaNotFoundError} When one is not a stored media.
 * @throws {CoverNotImageError} When the social image is of another kind, naming the field `socialImage`.
 * @throws {CvNotDocumentError} When a CV is of another kind, naming the field `cv.<locale>`.
 * @returns {Promise<MediaRecord[]>} The stored media.
 */
async function settingsMedia(
  media: MediaRepository,
  settings: SiteSettings,
): Promise<MediaRecord[]> {
  const ids: string[] = settings.mediaIds();
  const records: MediaRecord[] = await media.existing(ids);
  // The database matches a uuid whatever its case, and an identifier written otherwise is not the one stored.
  const unknown: string[] = ids.filter(
    (id: string): boolean => !records.some((record: MediaRecord): boolean => record.id === id),
  );
  if (unknown.length > 0) {
    throw new MediaNotFoundError(unknown);
  }
  const { socialImage, cv }: SiteSettingsRevision = settings.snapshot();
  assertImageCover(new Map(socialImage === null ? [] : [['socialImage', socialImage]]), records);
  const rejected: string[] = LOCALES.filter((locale: Locale): boolean =>
    records.some(
      (record: MediaRecord): boolean => record.id === cv[locale] && record.kind !== 'document',
    ),
  ).map((locale: Locale): string => `cv.${locale}`);
  if (rejected.length > 0) {
    throw new CvNotDocumentError(rejected);
  }
  return records;
}

/**
 * Class ReviseSiteSettings
 * @class ReviseSiteSettings
 *
 * @description
 * Replaces the settings of the public site with optimistic locking, keeps the purge state of their
 * media in step (D40) and advances the content revision in the same unit of work.
 */
export class ReviseSiteSettings {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Wires the transaction boundary and the request clock.
   *
   * @param {SiteSettingsUnitOfWork} unitOfWork - Atomic settings, media and revision writes.
   * @param {Clock} clock - Rebuild request time.
   */
  public constructor(
    private readonly unitOfWork: SiteSettingsUnitOfWork,
    private readonly clock: Clock,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method execute
   * @method execute
   *
   * @description
   * Validates the draft, then writes it if the stored version is still `expectedVersion`. A media no
   * longer referenced starts its purge grace period and a new one leaves it.
   *
   * @param {number} expectedVersion - Version read by the client (`If-Match`).
   * @param {SiteSettingsDraft} draft - Unvalidated settings.
   * @throws {InvalidValueError} When a field breaks a rule of the settings.
   * @throws {MediaNotFoundError} When the social image or a CV is not a stored media.
   * @throws {CoverNotImageError} When the social image is not an image.
   * @throws {CvNotDocumentError} When a CV is not a document.
   * @throws {VersionMismatchError} When the settings changed since they were read.
   * @returns {Promise<SiteSettingsChangeResult>} Revised settings, their media and queued revision.
   */
  public async execute(
    expectedVersion: number,
    draft: SiteSettingsDraft,
  ): Promise<SiteSettingsChangeResult> {
    const revision: SiteSettingsRevision = SiteSettings.revisionOf(draft);
    return this.unitOfWork.run(
      async ({
        settings,
        media,
        buildRequests,
      }: SiteSettingsRepositories): Promise<SiteSettingsChangeResult> => {
        const current: SiteSettings = await settings.load();
        const before: string[] = current.mediaIds();
        current.revise(revision);
        const after: string[] = current.mediaIds();
        const records: MediaRecord[] = await settingsMedia(media, current);
        const version: number = await settings.save(current, expectedVersion);
        const removed: string[] = before.filter((id: string): boolean => !after.includes(id));
        const added: string[] = after.filter((id: string): boolean => !before.includes(id));
        if (removed.length > 0) await media.markUnlinked(removed, this.clock.now());
        if (added.length > 0) await media.relink(added);
        return {
          settings: SiteSettings.rehydrate({ ...current.snapshot(), version }),
          media: records,
          revision: await buildRequests.request(this.clock.now()),
        };
      },
    );
  }
  // #endregion
}

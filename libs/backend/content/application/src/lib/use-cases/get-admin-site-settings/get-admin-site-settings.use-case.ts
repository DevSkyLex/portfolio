import type { SiteSettings } from '@vfortin/content-domain';
import type {
  MediaRecord,
  MediaRepository,
  SiteSettingsRepository,
} from '@internal/content-application/lib/ports/content/content.ports';

/**
 * Interface AdminSiteSettingsView
 * @interface AdminSiteSettingsView
 *
 * @description
 * Site settings with the stored media they reference.
 */
export interface AdminSiteSettingsView {
  // #region Properties
  /**
   * Property settings
   * @readonly
   *
   * @description
   * Settings with their version.
   */
  readonly settings: SiteSettings;

  /**
   * Property media
   * @readonly
   *
   * @description
   * Stored media of the social image: none or one.
   */
  readonly media: readonly MediaRecord[];
  // #endregion
}

/**
 * Class GetAdminSiteSettings
 * @class GetAdminSiteSettings
 *
 * @description
 * Loads the settings of the public site for the administration.
 */
export class GetAdminSiteSettings {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Receives the settings and media repositories.
   *
   * @param {SiteSettingsRepository} settings - Singleton settings.
   * @param {MediaRepository} media - Media rows.
   */
  public constructor(
    private readonly settings: SiteSettingsRepository,
    private readonly media: MediaRepository,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method execute
   * @method execute
   *
   * @description
   * Returns the stored settings, or the default ones at version 1.
   *
   * @returns {Promise<AdminSiteSettingsView>} Settings and their media.
   */
  public async execute(): Promise<AdminSiteSettingsView> {
    const settings: SiteSettings = await this.settings.load();
    return { settings, media: await this.media.existing(settings.mediaIds()) };
  }
  // #endregion
}

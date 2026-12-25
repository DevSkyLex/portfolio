import { Body, Controller, Get, Header, Inject, Put, Res } from '@nestjs/common';
import { AdminOnly } from '@vfortin/backend-auth';
import { IfMatchVersion, ZodValidationPipe, versionEtag } from '@vfortin/backend-http';
import {
  type AdminSiteSettingsView,
  GetAdminSiteSettings,
  ReviseSiteSettings,
} from '@vfortin/content-application';
import {
  type AdminSiteSettingsDto,
  type SiteSettingsRequest,
  SiteSettingsRequestSchema,
} from '@vfortin/content-contracts';
import type { Response } from 'express';
import {
  toAdminSiteSettingsDto,
  toSiteSettingsDraft,
} from '@internal/content-adapters-in/lib/http/presenters/admin-site-settings/admin-site-settings.presenter';

/**
 * Class AdminSiteSettingsController
 * @class AdminSiteSettingsController
 *
 * @description
 * Administration of the public site's settings under `/api/content/admin/site-settings`. A revision
 * takes the version in `If-Match` and is published at once with a new content revision. `@AdminOnly`
 * runs before the body pipe, so an anonymous call is answered 401 whatever it sends.
 */
@Controller('content/admin/site-settings')
@AdminOnly()
export class AdminSiteSettingsController {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Injects the settings query and command.
   *
   * @param {GetAdminSiteSettings} getSettings - Loads the settings.
   * @param {ReviseSiteSettings} reviseSettings - Revises the settings.
   */
  public constructor(
    @Inject(GetAdminSiteSettings) private readonly getSettings: GetAdminSiteSettings,
    @Inject(ReviseSiteSettings) private readonly reviseSettings: ReviseSiteSettings,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method get
   * @method get
   *
   * @description
   * Returns the settings with their version as `ETag`.
   *
   * @param {Response} response - Response receiving the `ETag`.
   * @returns {Promise<AdminSiteSettingsDto>} Settings.
   */
  @Get()
  @Header('Cache-Control', 'no-store')
  public async get(@Res({ passthrough: true }) response: Response): Promise<AdminSiteSettingsDto> {
    return this.respond(response, await this.getSettings.execute());
  }

  /**
   * Method revise
   * @method revise
   *
   * @description
   * Replaces the settings if they still have the `If-Match` version.
   *
   * @param {number} expectedVersion - Version parsed from `If-Match`.
   * @param {SiteSettingsRequest} body - Contract-validated revision.
   * @param {Response} response - Response receiving the new `ETag`.
   * @returns {Promise<AdminSiteSettingsDto>} Revised settings.
   */
  @Put()
  public async revise(
    @IfMatchVersion() expectedVersion: number,
    @Body(new ZodValidationPipe(SiteSettingsRequestSchema)) body: SiteSettingsRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AdminSiteSettingsDto> {
    return this.respond(
      response,
      await this.reviseSettings.execute(expectedVersion, toSiteSettingsDraft(body)),
    );
  }

  /**
   * Method respond
   * @method respond
   *
   * @description
   * Presents the settings and publishes their version as `ETag`.
   *
   * @param {Response} response - Response receiving the `ETag`.
   * @param {AdminSiteSettingsView} view - Settings and their media.
   * @returns {AdminSiteSettingsDto} Settings.
   */
  private respond(response: Response, view: AdminSiteSettingsView): AdminSiteSettingsDto {
    response.setHeader('ETag', versionEtag(view.settings.version));
    return toAdminSiteSettingsDto(view);
  }
  // #endregion
}

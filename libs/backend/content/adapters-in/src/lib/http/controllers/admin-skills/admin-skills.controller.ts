import { Body, Controller, Get, Header, Inject, Put, Res } from '@nestjs/common';
import { AdminOnly } from '@vfortin/backend-auth';
import { IfMatchVersion, ZodValidationPipe, versionEtag } from '@vfortin/backend-http';
import { GetAdminSkills, ReviseSkills, type SkillGroupList } from '@vfortin/content-application';
import {
  type AdminSkillsDto,
  type SkillsRequest,
  SkillsRequestSchema,
} from '@vfortin/content-contracts';
import type { Response } from 'express';
import {
  toAdminSkillsDto,
  toSkillGroupDrafts,
} from '@internal/content-adapters-in/lib/http/presenters/admin-skills/admin-skills.presenter';

/**
 * Class AdminSkillsController
 * @class AdminSkillsController
 *
 * @description
 * Administration of the skill groups under `/api/content/admin/skills`, read and replaced as one
 * document. A revision takes the list version in `If-Match` and is published at once with a new content
 * revision. `@AdminOnly` runs before the body pipe, so an anonymous call is answered 401 whatever it
 * sends.
 */
@Controller('content/admin/skills')
@AdminOnly()
export class AdminSkillsController {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Injects the skills query and command.
   *
   * @param {GetAdminSkills} getSkills - Loads the groups.
   * @param {ReviseSkills} reviseSkills - Replaces the groups.
   */
  public constructor(
    @Inject(GetAdminSkills) private readonly getSkills: GetAdminSkills,
    @Inject(ReviseSkills) private readonly reviseSkills: ReviseSkills,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method get
   * @method get
   *
   * @description
   * Returns the groups in their order with the list version as `ETag`.
   *
   * @param {Response} response - Response receiving the `ETag`.
   * @returns {Promise<AdminSkillsDto>} Groups.
   */
  @Get()
  @Header('Cache-Control', 'no-store')
  public async get(@Res({ passthrough: true }) response: Response): Promise<AdminSkillsDto> {
    return this.respond(response, await this.getSkills.execute());
  }

  /**
   * Method revise
   * @method revise
   *
   * @description
   * Replaces the whole list if it still has the `If-Match` version.
   *
   * @param {number} expectedVersion - List version parsed from `If-Match`.
   * @param {SkillsRequest} body - Contract-validated list.
   * @param {Response} response - Response receiving the new `ETag`.
   * @returns {Promise<AdminSkillsDto>} Revised groups.
   */
  @Put()
  public async revise(
    @IfMatchVersion() expectedVersion: number,
    @Body(new ZodValidationPipe(SkillsRequestSchema)) body: SkillsRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AdminSkillsDto> {
    return this.respond(
      response,
      await this.reviseSkills.execute(expectedVersion, toSkillGroupDrafts(body)),
    );
  }

  /**
   * Method respond
   * @method respond
   *
   * @description
   * Presents the groups and publishes the list version as `ETag`.
   *
   * @param {Response} response - Response receiving the `ETag`.
   * @param {SkillGroupList} list - Groups and list version.
   * @returns {AdminSkillsDto} Groups.
   */
  private respond(response: Response, list: SkillGroupList): AdminSkillsDto {
    response.setHeader('ETag', versionEtag(list.version));
    return toAdminSkillsDto(list);
  }
  // #endregion
}

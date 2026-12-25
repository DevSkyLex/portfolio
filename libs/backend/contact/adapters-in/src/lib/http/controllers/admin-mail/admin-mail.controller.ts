import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Put,
  Res,
} from '@nestjs/common';
import { AdminOnly } from '@vfortin/backend-auth';
import { IfMatchVersion, versionEtag, ZodValidationPipe } from '@vfortin/backend-http';
import {
  CreateMailTemplate,
  DeleteMailTemplate,
  GetMailSettings,
  ListMailTemplates,
  PreviewMail,
  ReviseMailTemplate,
  SendTestMail,
} from '@vfortin/contact-application';
import {
  type MailPreview,
  type MailPreviewRequest,
  MailPreviewRequestSchema,
  type MailSettingsDto,
  type MailTemplateDto,
  type MailTemplateList,
  type MailTemplateRequest,
  MailTemplateRequestSchema,
} from '@vfortin/contact-contracts';
import type { Response } from 'express';
import { toMailTemplateDto } from '@internal/contact-adapters-in/lib/http/presenters/mail-template/mail-template.presenter';

/**
 * Class AdminMailController
 * @class AdminMailController
 *
 * @description
 * Shows how the mails leave the service and lets an authenticated administrator edit, preview and test their texts.
 */
@Controller('contact/admin/mail')
@AdminOnly()
export class AdminMailController {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Stores the use cases of the settings and the templates.
   * @param {GetMailSettings} getSettings - Active transport and addresses.
   * @param {ListMailTemplates} listTemplates - Every template.
   * @param {CreateMailTemplate} createTemplate - New reply template.
   * @param {ReviseMailTemplate} reviseTemplate - Change of a template.
   * @param {DeleteMailTemplate} deleteTemplate - Removal or reset of a template.
   * @param {PreviewMail} previewMail - Rendering of a text being edited.
   * @param {SendTestMail} sendTest - Immediate send to the owner.
   */
  public constructor(
    @Inject(GetMailSettings) private readonly getSettings: GetMailSettings,
    @Inject(ListMailTemplates) private readonly listTemplates: ListMailTemplates,
    @Inject(CreateMailTemplate) private readonly createTemplate: CreateMailTemplate,
    @Inject(ReviseMailTemplate) private readonly reviseTemplate: ReviseMailTemplate,
    @Inject(DeleteMailTemplate) private readonly deleteTemplate: DeleteMailTemplate,
    @Inject(PreviewMail) private readonly previewMail: PreviewMail,
    @Inject(SendTestMail) private readonly sendTest: SendTestMail,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method settings
   * @method settings
   *
   * @description
   * Reads the active transport and the addresses.
   * @returns {Promise<MailSettingsDto>} Settings without any credential.
   */
  @Get('settings')
  @Header('Cache-Control', 'no-store')
  public async settings(): Promise<MailSettingsDto> {
    const { transport, from, replyTo, notifyTo, acknowledgement } =
      await this.getSettings.execute();
    return { transport, from, replyTo, notifyTo, acknowledgement };
  }

  /**
   * Method templates
   * @method templates
   *
   * @description
   * Lists the shipped, changed and added templates.
   * @returns {Promise<MailTemplateList>} Every template.
   */
  @Get('templates')
  @Header('Cache-Control', 'no-store')
  public async templates(): Promise<MailTemplateList> {
    const member: MailTemplateDto[] = (await this.listTemplates.execute()).map(
      (template): MailTemplateDto => toMailTemplateDto(template),
    );
    return { member, totalItems: member.length };
  }

  /**
   * Method create
   * @method create
   *
   * @description
   * Adds a reply template.
   * @param {MailTemplateRequest} body - Text of the template.
   * @param {Response} response - Express response receiving the version as ETag.
   * @returns {Promise<MailTemplateDto>} Stored template.
   */
  @Post('templates')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  public async create(
    @Body(new ZodValidationPipe(MailTemplateRequestSchema)) body: MailTemplateRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<MailTemplateDto> {
    const { template, version } = await this.createTemplate.execute(body);
    response.setHeader('ETag', versionEtag(version));
    return toMailTemplateDto(template, version);
  }

  /**
   * Method revise
   * @method revise
   *
   * @description
   * Saves the text of a template.
   * @param {string} id - Template identifier.
   * @param {number} expectedVersion - Version read before editing, 0 for an unchanged shipped text.
   * @param {MailTemplateRequest} body - New text.
   * @param {Response} response - Express response receiving the version as ETag.
   * @returns {Promise<MailTemplateDto>} Stored template.
   */
  @Put('templates/:id')
  @Header('Cache-Control', 'no-store')
  public async revise(
    @Param('id') id: string,
    @IfMatchVersion() expectedVersion: number,
    @Body(new ZodValidationPipe(MailTemplateRequestSchema)) body: MailTemplateRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<MailTemplateDto> {
    const { template, version } = await this.reviseTemplate.execute(id, expectedVersion, body);
    response.setHeader('ETag', versionEtag(version));
    return toMailTemplateDto(template, version);
  }

  /**
   * Method remove
   * @method remove
   *
   * @description
   * Removes an added template, or brings a shipped text back.
   * @param {string} id - Template identifier.
   * @param {number} expectedVersion - Version read before the deletion.
   * @returns {Promise<void>} Completion after deletion.
   */
  @Delete('templates/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  public async remove(
    @Param('id') id: string,
    @IfMatchVersion() expectedVersion: number,
  ): Promise<void> {
    await this.deleteTemplate.execute(id, expectedVersion);
  }

  /**
   * Method preview
   * @method preview
   *
   * @description
   * Renders a text being edited with fictional values.
   * @param {MailPreviewRequest} body - Text to render.
   * @returns {MailPreview} Rendered mail.
   */
  @Post('preview')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  public preview(
    @Body(new ZodValidationPipe(MailPreviewRequestSchema)) body: MailPreviewRequest,
  ): MailPreview {
    const { subject, html, text } = this.previewMail.execute(body);
    return { subject, html, text };
  }

  /**
   * Method test
   * @method test
   *
   * @description
   * Sends a text being edited to the configured address of the owner.
   * @param {MailPreviewRequest} body - Text to send.
   * @returns {Promise<void>} Completion once the transport accepted the mail.
   */
  @Post('test')
  @HttpCode(HttpStatus.NO_CONTENT)
  public async test(
    @Body(new ZodValidationPipe(MailPreviewRequestSchema)) body: MailPreviewRequest,
  ): Promise<void> {
    await this.sendTest.execute(body);
  }
  // #endregion
}

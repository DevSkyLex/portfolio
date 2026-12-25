import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Res,
} from '@nestjs/common';
import { AdminOnly } from '@vfortin/backend-auth';
import { IfMatchVersion, versionEtag, ZodValidationPipe } from '@vfortin/backend-http';
import {
  ListContactReplies,
  ReplyToContactMessage,
  RetryContactReply,
} from '@vfortin/contact-application';
import {
  type ContactReplyAccepted,
  type ContactReplyDto,
  type ContactReplyList,
  type ContactReplyRequest,
  ContactReplyRequestSchema,
} from '@vfortin/contact-contracts';
import type { Response } from 'express';
import { toContactMessageDto } from '@internal/contact-adapters-in/lib/http/presenters/contact-message/contact-message.presenter';
import { toContactReplyDto } from '@internal/contact-adapters-in/lib/http/presenters/contact-reply/contact-reply.presenter';

/**
 * Class AdminContactReplyController
 * @class AdminContactReplyController
 *
 * @description
 * Lists, sends and retries the replies to a message for an authenticated administrator.
 */
@Controller('contact/admin/messages/:id/replies')
@AdminOnly()
export class AdminContactReplyController {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Stores the use cases of the replies.
   * @param {ListContactReplies} listReplies - Replies of a message.
   * @param {ReplyToContactMessage} replyToMessage - New reply.
   * @param {RetryContactReply} retryReply - Second delivery of a failed reply.
   */
  public constructor(
    @Inject(ListContactReplies) private readonly listReplies: ListContactReplies,
    @Inject(ReplyToContactMessage) private readonly replyToMessage: ReplyToContactMessage,
    @Inject(RetryContactReply) private readonly retryReply: RetryContactReply,
  ) {}
  // #endregion

  // #region Methods
  /**
   * Method list
   * @method list
   *
   * @description
   * Reads the replies, oldest first, with the values of the template variables.
   * @param {string} id - Message identifier.
   * @returns {Promise<ContactReplyList>} Replies and values.
   */
  @Get()
  @Header('Cache-Control', 'no-store')
  public async list(@Param('id') id: string): Promise<ContactReplyList> {
    const { replies, variables } = await this.listReplies.execute(id);
    return {
      member: replies.map((stored): ContactReplyDto => toContactReplyDto(stored)),
      totalItems: replies.length,
      variables,
    };
  }

  /**
   * Method reply
   * @method reply
   *
   * @description
   * Queues a reply to the address of the message.
   * @param {string} id - Message identifier.
   * @param {number} expectedVersion - Version of the message read before answering.
   * @param {ContactReplyRequest} body - Text of the reply.
   * @param {Response} response - Express response receiving the new version of the message as ETag.
   * @returns {Promise<ContactReplyAccepted>} Queued reply and answered message.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  public async reply(
    @Param('id') id: string,
    @IfMatchVersion() expectedVersion: number,
    @Body(new ZodValidationPipe(ContactReplyRequestSchema)) body: ContactReplyRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ContactReplyAccepted> {
    const { stored, message, version } = await this.replyToMessage.execute({
      messageId: id,
      expectedVersion,
      subject: body.subject,
      body: body.body,
    });
    response.setHeader('ETag', versionEtag(version));
    return { reply: toContactReplyDto(stored), message: toContactMessageDto(message, version) };
  }

  /**
   * Method retry
   * @method retry
   *
   * @description
   * Queues a failed reply again.
   * @param {string} id - Message identifier.
   * @param {string} replyId - Reply identifier.
   * @returns {Promise<ContactReplyDto>} Queued reply.
   */
  @Post(':replyId/retry')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  public async retry(
    @Param('id') id: string,
    @Param('replyId') replyId: string,
  ): Promise<ContactReplyDto> {
    return toContactReplyDto(await this.retryReply.execute(id, replyId));
  }
  // #endregion
}

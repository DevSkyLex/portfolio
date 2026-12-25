import type {
  ContactReplyAccepted,
  ContactReplyDto,
  ContactReplyList,
} from '@vfortin/contact-contracts';
import { toAdminMessage } from '@internal/contact-web-data-access/lib/adapters/admin-message/admin-message.adapter';
import type { AcceptedReply } from '@internal/contact-web-data-access/lib/models/admin-reply/accepted-reply.interface';
import type { AdminReply } from '@internal/contact-web-data-access/lib/models/admin-reply/admin-reply.interface';
import type { AdminReplyList } from '@internal/contact-web-data-access/lib/models/admin-reply/admin-reply-list.interface';

/**
 * Function toAdminReply
 *
 * @description
 * Copies the supported fields of a reply.
 *
 * @param {ContactReplyDto} dto - Reply of the API.
 *
 * @returns {AdminReply} Presentation record.
 */
export function toAdminReply(dto: ContactReplyDto): AdminReply {
  return {
    id: dto.id,
    subject: dto.subject,
    body: dto.body,
    createdAt: dto.createdAt,
    status: dto.status,
    sentAt: dto.sentAt,
    failure: dto.failure,
  };
}

/**
 * Function toAdminReplyList
 *
 * @description
 * Adapts the replies of a message and the values of the template variables.
 *
 * @param {ContactReplyList} dto - List of the API.
 *
 * @returns {AdminReplyList} Replies and values.
 */
export function toAdminReplyList(dto: ContactReplyList): AdminReplyList {
  const { name, company, subject, date } = dto.variables;
  return { replies: dto.member.map(toAdminReply), variables: { name, company, subject, date } };
}

/**
 * Function toAcceptedReply
 *
 * @description
 * Adapts a queued reply and its answered message.
 *
 * @param {ContactReplyAccepted} dto - Answer of the API.
 *
 * @returns {AcceptedReply} Reply and message.
 */
export function toAcceptedReply(dto: ContactReplyAccepted): AcceptedReply {
  return { reply: toAdminReply(dto.reply), message: toAdminMessage(dto.message) };
}

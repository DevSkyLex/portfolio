import type { StoredReply } from '@vfortin/contact-application';
import type { ContactReplyDto, ContactReplyStatusDto } from '@vfortin/contact-contracts';
import type {
  ContactReplyProps,
  NotificationJobProps,
  NotificationJobStatus,
} from '@vfortin/contact-domain';

/**
 * Constant STATUSES
 * @readonly
 *
 * @description
 * Reply state shown for each state of its job.
 *
 * @type {Readonly<Record<NotificationJobStatus, ContactReplyStatusDto>>}
 */
const STATUSES: Readonly<Record<NotificationJobStatus, ContactReplyStatusDto>> = {
  pending: 'queued',
  sent: 'sent',
  failed: 'failed',
};

/**
 * Function toContactReplyDto
 *
 * @description
 * Serializes a reply with the delivery state of its job.
 * @param {StoredReply} stored - Reply and its job.
 * @returns {ContactReplyDto} Reply of the administration.
 */
export function toContactReplyDto({ reply, job }: StoredReply): ContactReplyDto {
  const { id, subject, body, createdAt }: ContactReplyProps = reply.snapshot();
  const { status, sentAt }: NotificationJobProps = job.snapshot();
  return {
    id,
    subject,
    body,
    createdAt: createdAt.toISOString(),
    status: STATUSES[status],
    sentAt: sentAt?.toISOString() ?? null,
    failure: job.failure,
  };
}

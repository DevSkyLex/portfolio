import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  ContactReplyAccepted,
  ContactReplyDto,
  ContactReplyList,
  ContactReplyRequest,
} from '@vfortin/contact-contracts';
import { type Observable, map } from 'rxjs';
import {
  toAcceptedReply,
  toAdminReply,
  toAdminReplyList,
} from '@internal/contact-web-data-access/lib/adapters/admin-reply/admin-reply.adapter';
import { ADMIN_MESSAGES_URL } from '@internal/contact-web-data-access/lib/constants/admin-messages.constants';
import type { AdminMessage } from '@internal/contact-web-data-access/lib/models/admin-message/admin-message.type';
import type { AcceptedReply } from '@internal/contact-web-data-access/lib/models/admin-reply/accepted-reply.interface';
import type { AdminReply } from '@internal/contact-web-data-access/lib/models/admin-reply/admin-reply.interface';
import type { AdminReplyList } from '@internal/contact-web-data-access/lib/models/admin-reply/admin-reply-list.interface';
import type { ReplyDraft } from '@internal/contact-web-data-access/lib/models/admin-reply/reply-draft.interface';
import { ifMatch } from '@internal/contact-web-data-access/lib/utils/if-match/if-match.utils';

/**
 * Service AdminRepliesApiService
 * @class AdminRepliesApiService
 *
 * @description
 * Calls the replies of the inbox API; the identity interceptor supplies the access token.
 */
@Injectable({ providedIn: 'root' })
export class AdminRepliesApiService {
  // #region Properties
  /**
   * Property http
   * @readonly
   *
   * @description
   * Angular HTTP client.
   *
   * @type {HttpClient}
   */
  private readonly http: HttpClient = inject<HttpClient>(HttpClient);
  // #endregion

  // #region Methods
  /**
   * Method list
   * @method list
   *
   * @description
   * Reads the replies of a message.
   *
   * @param {string} messageId - Message identifier.
   *
   * @returns {Observable<AdminReplyList>} Replies and values of the template variables.
   */
  public list(messageId: string): Observable<AdminReplyList> {
    return this.http
      .get<ContactReplyList>(this.url(messageId))
      .pipe(map((list: ContactReplyList): AdminReplyList => toAdminReplyList(list)));
  }

  /**
   * Method send
   * @method send
   *
   * @description
   * Queues a reply with the version of the message in `If-Match`.
   *
   * @param {AdminMessage} message - Message to answer, as last read.
   * @param {ReplyDraft} draft - Text of the reply.
   *
   * @returns {Observable<AcceptedReply>} Queued reply and answered message.
   */
  public send(message: AdminMessage, draft: ReplyDraft): Observable<AcceptedReply> {
    const body: ContactReplyRequest = { subject: draft.subject, body: draft.body };
    return this.http
      .post<ContactReplyAccepted>(this.url(message.id), body, ifMatch(message.version))
      .pipe(map((accepted: ContactReplyAccepted): AcceptedReply => toAcceptedReply(accepted)));
  }

  /**
   * Method retry
   * @method retry
   *
   * @description
   * Queues a failed reply again.
   *
   * @param {string} messageId - Message identifier.
   * @param {string} replyId - Reply identifier.
   *
   * @returns {Observable<AdminReply>} Queued reply.
   */
  public retry(messageId: string, replyId: string): Observable<AdminReply> {
    return this.http
      .post<ContactReplyDto>(`${this.url(messageId)}/${encodeURIComponent(replyId)}/retry`, null)
      .pipe(map((reply: ContactReplyDto): AdminReply => toAdminReply(reply)));
  }

  /**
   * Method url
   * @method url
   *
   * @description
   * Address of the replies of a message.
   *
   * @param {string} messageId - Message identifier.
   *
   * @returns {string} Same-origin endpoint.
   */
  private url(messageId: string): string {
    return `${ADMIN_MESSAGES_URL}/${encodeURIComponent(messageId)}/replies`;
  }
  // #endregion
}

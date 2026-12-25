import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  MailPreview,
  MailSettingsDto,
  MailTemplateDto,
  MailTemplateList,
} from '@vfortin/contact-contracts';
import { type Observable, map } from 'rxjs';
import {
  toAdminMailSettings,
  toAdminMailTemplate,
  toMailPreviewRequest,
  toMailTemplateRequest,
  toRenderedMail,
} from '@internal/contact-web-data-access/lib/adapters/admin-mail/admin-mail.adapter';
import { ADMIN_MAIL_URL } from '@internal/contact-web-data-access/lib/constants/admin-mail.constants';
import type { AdminMailSettings } from '@internal/contact-web-data-access/lib/models/admin-mail/admin-mail-settings.interface';
import type { AdminMailTemplate } from '@internal/contact-web-data-access/lib/models/admin-mail/admin-mail-template.interface';
import type { MailSample } from '@internal/contact-web-data-access/lib/models/admin-mail/mail-sample.interface';
import type { MailTemplateDraft } from '@internal/contact-web-data-access/lib/models/admin-mail/mail-template-draft.interface';
import type { RenderedMail } from '@internal/contact-web-data-access/lib/models/admin-mail/rendered-mail.interface';
import { ifMatch } from '@internal/contact-web-data-access/lib/utils/if-match/if-match.utils';

/**
 * Service AdminMailApiService
 * @class AdminMailApiService
 *
 * @description
 * Calls the mail settings, templates, preview and test of the contact API; the identity interceptor supplies the
 * access token.
 */
@Injectable({ providedIn: 'root' })
export class AdminMailApiService {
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
   * Method settings
   * @method settings
   *
   * @description
   * Reads the active transport and the addresses.
   *
   * @returns {Observable<AdminMailSettings>} Read-only settings.
   */
  public settings(): Observable<AdminMailSettings> {
    return this.http
      .get<MailSettingsDto>(`${ADMIN_MAIL_URL}/settings`)
      .pipe(map((settings: MailSettingsDto): AdminMailSettings => toAdminMailSettings(settings)));
  }

  /**
   * Method templates
   * @method templates
   *
   * @description
   * Reads every template.
   *
   * @returns {Observable<AdminMailTemplate[]>} Notification, acknowledgement, then the replies.
   */
  public templates(): Observable<AdminMailTemplate[]> {
    return this.http
      .get<MailTemplateList>(`${ADMIN_MAIL_URL}/templates`)
      .pipe(
        map((list: MailTemplateList): AdminMailTemplate[] => list.member.map(toAdminMailTemplate)),
      );
  }

  /**
   * Method create
   * @method create
   *
   * @description
   * Adds a reply template.
   *
   * @param {MailTemplateDraft} draft - Form value.
   *
   * @returns {Observable<AdminMailTemplate>} Stored template.
   */
  public create(draft: MailTemplateDraft): Observable<AdminMailTemplate> {
    return this.http
      .post<MailTemplateDto>(`${ADMIN_MAIL_URL}/templates`, toMailTemplateRequest(draft))
      .pipe(map((template: MailTemplateDto): AdminMailTemplate => toAdminMailTemplate(template)));
  }

  /**
   * Method revise
   * @method revise
   *
   * @description
   * Saves a template with its observed version in `If-Match`.
   *
   * @param {AdminMailTemplate} template - Template as last read.
   * @param {MailTemplateDraft} draft - Form value.
   *
   * @returns {Observable<AdminMailTemplate>} Stored template.
   */
  public revise(
    template: AdminMailTemplate,
    draft: MailTemplateDraft,
  ): Observable<AdminMailTemplate> {
    return this.http
      .put<MailTemplateDto>(
        this.url(template),
        toMailTemplateRequest(draft),
        ifMatch(template.version),
      )
      .pipe(map((stored: MailTemplateDto): AdminMailTemplate => toAdminMailTemplate(stored)));
  }

  /**
   * Method remove
   * @method remove
   *
   * @description
   * Removes an added template, or brings a shipped text back.
   *
   * @param {AdminMailTemplate} template - Template as last read.
   *
   * @returns {Observable<void>} Completion of the deletion.
   */
  public remove(template: AdminMailTemplate): Observable<void> {
    return this.http.delete<void>(this.url(template), ifMatch(template.version));
  }

  /**
   * Method preview
   * @method preview
   *
   * @description
   * Renders a text with fictional values.
   *
   * @param {MailSample} sample - Text being edited.
   *
   * @returns {Observable<RenderedMail>} Rendered mail.
   */
  public preview(sample: MailSample): Observable<RenderedMail> {
    return this.http
      .post<MailPreview>(`${ADMIN_MAIL_URL}/preview`, toMailPreviewRequest(sample))
      .pipe(map((mail: MailPreview): RenderedMail => toRenderedMail(mail)));
  }

  /**
   * Method test
   * @method test
   *
   * @description
   * Sends a text to the mailbox of the owner.
   *
   * @param {MailSample} sample - Text being edited.
   *
   * @returns {Observable<void>} Completion once the transport accepted it.
   */
  public test(sample: MailSample): Observable<void> {
    return this.http.post<void>(`${ADMIN_MAIL_URL}/test`, toMailPreviewRequest(sample));
  }

  /**
   * Method url
   * @method url
   *
   * @description
   * Address of a template.
   *
   * @param {AdminMailTemplate} template - Template to address.
   *
   * @returns {string} Same-origin endpoint.
   */
  private url(template: AdminMailTemplate): string {
    return `${ADMIN_MAIL_URL}/templates/${encodeURIComponent(template.id)}`;
  }
  // #endregion
}

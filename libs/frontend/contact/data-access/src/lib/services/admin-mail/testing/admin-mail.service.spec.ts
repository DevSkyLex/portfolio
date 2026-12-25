import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MAIL_TEMPLATE_LIMITS, type MailTemplateDto } from '@vfortin/contact-contracts';
import { firstValueFrom } from 'rxjs';
import { MAIL_TEXT_LIMITS } from '@internal/contact-web-data-access/lib/constants/admin-mail.constants';
import type { AdminMailSettings } from '@internal/contact-web-data-access/lib/models/admin-mail/admin-mail-settings.interface';
import type { AdminMailTemplate } from '@internal/contact-web-data-access/lib/models/admin-mail/admin-mail-template.interface';
import type { MailSample } from '@internal/contact-web-data-access/lib/models/admin-mail/mail-sample.interface';
import type { RenderedMail } from '@internal/contact-web-data-access/lib/models/admin-mail/rendered-mail.interface';
import { AdminMailApiService } from '@internal/contact-web-data-access/lib/services/admin-mail/admin-mail.service';

/**
 * Constant BASE
 *
 * @description
 * Mail administration endpoint.
 *
 * @type {string}
 */
const BASE: string = '/api/contact/admin/mail';

/**
 * Constant template
 *
 * @description
 * Added reply template of the API.
 *
 * @type {MailTemplateDto}
 */
const template: MailTemplateDto = {
  id: 't1',
  kind: 'reply',
  name: 'Relance',
  enabled: true,
  subject: { fr: 'Re', en: 'Re' },
  body: { fr: 'Bonjour', en: 'Hello' },
  builtIn: false,
  variables: ['name'],
  updatedAt: '2026-11-03T10:00:00.000Z',
  version: 2,
};

/**
 * Function setup
 *
 * @description
 * Creates the subject and the HTTP testing backend.
 *
 * @returns {{ api: AdminMailApiService; backend: HttpTestingController }} Harness.
 */
function setup(): { api: AdminMailApiService; backend: HttpTestingController } {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  return {
    api: TestBed.inject<AdminMailApiService>(AdminMailApiService),
    backend: TestBed.inject<HttpTestingController>(HttpTestingController),
  };
}

describe('MAIL_TEXT_LIMITS', (): void => {
  it('keeps the limits of the contract', (): void => {
    expect(MAIL_TEXT_LIMITS).toEqual(MAIL_TEMPLATE_LIMITS);
  });
});

describe('AdminMailApiService', (): void => {
  afterEach((): void => TestBed.inject<HttpTestingController>(HttpTestingController).verify());

  it('reads the settings and the templates', async (): Promise<void> => {
    const { api, backend } = setup();
    const settings: AdminMailSettings = {
      transport: 'smtp',
      from: 'a@exemple.fr',
      replyTo: 'b@exemple.fr',
      notifyTo: 'b@exemple.fr',
      acknowledgement: false,
    };
    const reading: Promise<AdminMailSettings> = firstValueFrom(api.settings());
    backend.expectOne(`${BASE}/settings`).flush({ ...settings, future: true });
    await expect(reading).resolves.toEqual(settings);
    const listing: Promise<AdminMailTemplate[]> = firstValueFrom(api.templates());
    backend.expectOne(`${BASE}/templates`).flush({ member: [template], totalItems: 1 });
    await expect(listing).resolves.toEqual([template]);
  });

  it('writes the editable fields only, with the observed version', async (): Promise<void> => {
    const { api, backend } = setup();
    const { name, enabled, subject, body } = template;
    const creating: Promise<AdminMailTemplate> = firstValueFrom(api.create(template));
    const created: TestRequest = backend.expectOne(`${BASE}/templates`);
    expect(created.request.headers.has('if-match')).toBe(false);
    expect(created.request.body).toEqual({ name, enabled, subject, body });
    created.flush(template);
    await creating;

    const revising: Promise<AdminMailTemplate> = firstValueFrom(api.revise(template, template));
    const revised: TestRequest = backend.expectOne(`${BASE}/templates/t1`);
    expect(revised.request.method).toBe('PUT');
    expect(revised.request.headers.get('if-match')).toBe('"2"');
    revised.flush({ ...template, version: 3 });
    await expect(revising).resolves.toMatchObject({ version: 3 });

    const removing: Promise<void> = firstValueFrom(api.remove({ ...template, version: 0 }));
    const removed: TestRequest = backend.expectOne(`${BASE}/templates/t1`);
    expect(removed.request.method).toBe('DELETE');
    expect(removed.request.headers.get('if-match')).toBe('"0"');
    removed.flush(null, { status: 204, statusText: 'No Content' });
    await removing;
  });

  it('previews and tests a text', async (): Promise<void> => {
    const { api, backend } = setup();
    const sample: MailSample = { kind: 'reply', locale: 'fr', subject: 'Re', body: 'Bonjour' };
    const rendering: Promise<RenderedMail> = firstValueFrom(api.preview(sample));
    const preview: TestRequest = backend.expectOne(`${BASE}/preview`);
    expect(preview.request.body).toEqual(sample);
    preview.flush({ subject: 'Re', html: '<p>', text: 'Bonjour' });
    await expect(rendering).resolves.toEqual({ subject: 'Re', html: '<p>', text: 'Bonjour' });
    const testing: Promise<void> = firstValueFrom(api.test(sample));
    const test: TestRequest = backend.expectOne(`${BASE}/test`);
    expect(test.request.body).toEqual(sample);
    test.flush(null, { status: 204, statusText: 'No Content' });
    await testing;
  });
});

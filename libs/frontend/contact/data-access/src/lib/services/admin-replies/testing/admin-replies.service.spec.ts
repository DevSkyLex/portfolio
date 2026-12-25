import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { ContactMessageDto, ContactReplyDto } from '@vfortin/contact-contracts';
import { firstValueFrom } from 'rxjs';
import type { AcceptedReply } from '@internal/contact-web-data-access/lib/models/admin-reply/accepted-reply.interface';
import type { AdminReply } from '@internal/contact-web-data-access/lib/models/admin-reply/admin-reply.interface';
import type { AdminReplyList } from '@internal/contact-web-data-access/lib/models/admin-reply/admin-reply-list.interface';
import { AdminRepliesApiService } from '@internal/contact-web-data-access/lib/services/admin-replies/admin-replies.service';

/**
 * Constant message
 *
 * @description
 * Message of the API, with an identifier that needs encoding.
 *
 * @type {ContactMessageDto}
 */
const message: ContactMessageDto = {
  id: 'm 1',
  name: 'Camille Martin',
  company: null,
  email: 'camille@exemple.fr',
  subject: 'job',
  message: 'Bonjour, nous recrutons.',
  locale: 'fr',
  status: 'received',
  receivedAt: '2026-11-02T10:00:00.000Z',
  purgeAt: '2029-11-02T10:00:00.000Z',
  answeredAt: null,
  version: 3,
};

/**
 * Constant reply
 *
 * @description
 * Queued reply of the API.
 *
 * @type {ContactReplyDto}
 */
const reply: ContactReplyDto = {
  id: 'r1',
  subject: 'Re',
  body: 'Bonjour',
  createdAt: '2026-11-03T10:00:00.000Z',
  status: 'queued',
  sentAt: null,
  failure: null,
};

/**
 * Constant BASE
 *
 * @description
 * Replies of the message.
 *
 * @type {string}
 */
const BASE: string = '/api/contact/admin/messages/m%201/replies';

/**
 * Function setup
 *
 * @description
 * Creates the subject and the HTTP testing backend.
 *
 * @returns {{ api: AdminRepliesApiService; backend: HttpTestingController }} Harness.
 */
function setup(): { api: AdminRepliesApiService; backend: HttpTestingController } {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  return {
    api: TestBed.inject<AdminRepliesApiService>(AdminRepliesApiService),
    backend: TestBed.inject<HttpTestingController>(HttpTestingController),
  };
}

describe('AdminRepliesApiService', (): void => {
  afterEach((): void => TestBed.inject<HttpTestingController>(HttpTestingController).verify());

  it('lists the replies with the values of the variables', async (): Promise<void> => {
    const { api, backend } = setup();
    const reading: Promise<AdminReplyList> = firstValueFrom(api.list('m 1'));
    const variables: AdminReplyList['variables'] = {
      name: 'Camille Martin',
      company: '',
      subject: 'Une offre de poste',
      date: '2 novembre 2026',
    };
    backend.expectOne(BASE).flush({ member: [reply], totalItems: 1, variables });
    await expect(reading).resolves.toEqual({ replies: [reply], variables });
  });

  it('sends the text and the version only, never a recipient', async (): Promise<void> => {
    const { api, backend } = setup();
    const sending: Promise<AcceptedReply> = firstValueFrom(
      api.send(message, { subject: 'Re', body: 'Bonjour' }),
    );
    const call: TestRequest = backend.expectOne(BASE);
    expect(call.request.method).toBe('POST');
    expect(call.request.headers.get('if-match')).toBe('"3"');
    expect(call.request.body).toEqual({ subject: 'Re', body: 'Bonjour' });
    call.flush({ reply, message: { ...message, status: 'read', version: 4 } });
    await expect(sending).resolves.toMatchObject({
      reply: { status: 'queued' },
      message: { status: 'read', version: 4 },
    });
  });

  it('queues a failed reply again', async (): Promise<void> => {
    const { api, backend } = setup();
    const retrying: Promise<AdminReply> = firstValueFrom(api.retry('m 1', 'r1'));
    const call: TestRequest = backend.expectOne(`${BASE}/r1/retry`);
    expect(call.request.method).toBe('POST');
    call.flush(reply);
    await expect(retrying).resolves.toEqual(reply);
  });
});

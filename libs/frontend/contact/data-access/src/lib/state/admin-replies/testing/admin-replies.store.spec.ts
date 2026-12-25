import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { NEVER, Subject, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import { REPLY_REFRESH_MS } from '@internal/contact-web-data-access/lib/constants/admin-mail.constants';
import type { AdminMessage } from '@internal/contact-web-data-access/lib/models/admin-message/admin-message.type';
import type { AdminReply } from '@internal/contact-web-data-access/lib/models/admin-reply/admin-reply.interface';
import type { AdminReplyList } from '@internal/contact-web-data-access/lib/models/admin-reply/admin-reply-list.interface';
import { AdminRepliesApiService } from '@internal/contact-web-data-access/lib/services/admin-replies/admin-replies.service';
import {
  AdminRepliesStore,
  type AdminRepliesStoreType,
} from '@internal/contact-web-data-access/lib/state/admin-replies/admin-replies.store';

/**
 * Constant message
 *
 * @description
 * Message open in the inbox.
 *
 * @type {AdminMessage}
 */
const message: AdminMessage = {
  id: 'm1',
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
  version: 1,
};

/**
 * Function reply
 *
 * @description
 * Builds a reply in a delivery state.
 *
 * @param {AdminReply['status']} status - Delivery state.
 * @param {string} id - Identifier.
 *
 * @returns {AdminReply} Reply.
 */
const reply = (status: AdminReply['status'], id: string = 'r1'): AdminReply => ({
  id,
  subject: 'Re',
  body: 'Bonjour',
  createdAt: '2026-11-03T10:00:00.000Z',
  status,
  sentAt: status === 'sent' ? '2026-11-03T10:00:15.000Z' : null,
  failure: status === 'failed' ? 'rejected' : null,
});

/**
 * Function list
 *
 * @description
 * Builds the answer of a reading.
 *
 * @param {readonly AdminReply[]} replies - Replies of the message.
 *
 * @returns {AdminReplyList} Replies and values.
 */
const list = (...replies: readonly AdminReply[]): AdminReplyList => ({
  replies,
  variables: { name: 'Camille', company: '', subject: 'Une offre de poste', date: 'hier' },
});

/**
 * Interface Harness
 * @interface Harness
 *
 * @description
 * Store with its mocked API.
 */
interface Harness {
  // #region Properties
  /**
   * Property store
   *
   * @description
   * Store under test.
   *
   * @type {AdminRepliesStoreType}
   */
  store: AdminRepliesStoreType;

  /**
   * Property api
   *
   * @description
   * Mocked calls.
   *
   * @type {{ list: Mock; send: Mock; retry: Mock }}
   */
  api: {
    list: Mock<AdminRepliesApiService['list']>;
    send: Mock<AdminRepliesApiService['send']>;
    retry: Mock<AdminRepliesApiService['retry']>;
  };
  // #endregion
}

/**
 * Function setup
 *
 * @description
 * Creates the store with a mocked API whose list is empty.
 *
 * @returns {Harness} Store and mocks.
 */
function setup(): Harness {
  const api: Harness['api'] = {
    list: vi.fn<AdminRepliesApiService['list']>(() => of(list())),
    send: vi.fn<AdminRepliesApiService['send']>(),
    retry: vi.fn<AdminRepliesApiService['retry']>(),
  };
  TestBed.configureTestingModule({
    providers: [AdminRepliesStore, { provide: AdminRepliesApiService, useValue: api }],
  });
  return { store: TestBed.inject<AdminRepliesStoreType>(AdminRepliesStore), api };
}

describe('AdminRepliesStore', (): void => {
  beforeEach((): void => {
    vi.useFakeTimers();
  });

  afterEach((): void => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });

  it('reads again while a reply is queued, silently, then stops', async (): Promise<void> => {
    const { store, api } = setup();
    api.list.mockReturnValueOnce(of(list(reply('queued'))));
    await store.open('m1');
    expect(store.variables()?.name).toBe('Camille');
    api.list.mockReturnValueOnce(throwError((): Error => new Error('offline')));
    await vi.advanceTimersByTimeAsync(REPLY_REFRESH_MS);
    expect(store.loadCallState().status).toBe('success');
    expect(store.replies()[0]?.status).toBe('queued');
    api.list.mockReturnValueOnce(of(list(reply('sent'))));
    await vi.advanceTimersByTimeAsync(REPLY_REFRESH_MS);
    expect(store.replies()[0]?.status).toBe('sent');
    await vi.advanceTimersByTimeAsync(REPLY_REFRESH_MS * 3);
    expect(api.list).toHaveBeenCalledTimes(3);
  });

  it('drops the answer of a message that is no longer open', async (): Promise<void> => {
    const { store, api } = setup();
    const late: Subject<AdminReplyList> = new Subject<AdminReplyList>();
    api.list.mockReturnValueOnce(late);
    const first: Promise<void> = store.open('m1');
    expect(store.loading()).toBe(true);
    await store.open('m2');
    late.next(list(reply('sent')));
    await first;
    expect(store.messageId()).toBe('m2');
    expect(store.replies()).toEqual([]);
    await store.open(null);
    await store.reload();
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('records a failed reading and reads again on demand', async (): Promise<void> => {
    const { store, api } = setup();
    api.list.mockReturnValueOnce(throwError((): Error => new HttpErrorResponse({ status: 503 })));
    await store.open('m1');
    expect(store.loadCallState().error?.status).toBe(503);
    await store.reload();
    expect(store.loadCallState().status).toBe('success');
  });

  it('sends one reply for a double click and returns the answered message', async (): Promise<void> => {
    const { store, api } = setup();
    await store.open('m1');
    const answer: Subject<{ reply: AdminReply; message: AdminMessage }> = new Subject();
    api.send.mockReturnValue(answer);
    const sending: Promise<AdminMessage | null> = store.send(message, { subject: 'Re', body: 'x' });
    await expect(store.send(message, { subject: 'Re', body: 'x' })).resolves.toBeNull();
    store.resetSendState();
    expect(store.sending()).toBe(true);
    answer.next({ reply: reply('queued'), message: { ...message, status: 'read', version: 2 } });
    await expect(sending).resolves.toMatchObject({ version: 2 });
    expect(api.send).toHaveBeenCalledTimes(1);
    expect(store.replies()).toHaveLength(1);
    api.list.mockReturnValueOnce(of(list(reply('sent'))));
    await vi.advanceTimersByTimeAsync(REPLY_REFRESH_MS);
    expect(store.replies()[0]?.status).toBe('sent');
  });

  it('shows once a reply that a background reading brought first', async (): Promise<void> => {
    const { store, api } = setup();
    api.list.mockReturnValueOnce(of(list(reply('queued', 'r0'))));
    await store.open('m1');
    const answer: Subject<{ reply: AdminReply; message: AdminMessage }> = new Subject();
    api.send.mockReturnValueOnce(answer);
    const sending: Promise<AdminMessage | null> = store.send(message, { subject: 'Re', body: 'x' });
    api.list.mockReturnValueOnce(of(list(reply('sent', 'r0'), reply('queued'))));
    await vi.advanceTimersByTimeAsync(REPLY_REFRESH_MS);
    answer.next({ reply: reply('queued'), message: { ...message, version: 2 } });
    await sending;
    expect(store.replies().map((item): string => item.id)).toEqual(['r0', 'r1']);
  });

  it('flags a message changed elsewhere, and keeps field errors', async (): Promise<void> => {
    const { store, api } = setup();
    await store.open('m1');
    api.send.mockReturnValueOnce(throwError((): Error => new HttpErrorResponse({ status: 412 })));
    await expect(store.send(message, { subject: 'Re', body: 'x' })).resolves.toBeNull();
    expect(store.conflict()).toBe(true);
    store.resetSendState();
    expect(store.conflict()).toBe(false);
    api.send.mockReturnValueOnce(
      throwError(
        (): Error =>
          new HttpErrorResponse({
            status: 422,
            error: {
              code: 'contact.invalid-mail',
              errors: [{ field: 'subject', message: 'required' }],
            },
          }),
      ),
    );
    await store.send(message, { subject: ' ', body: 'x' });
    expect(store.sendError()?.fieldErrors).toEqual([{ field: 'subject', message: 'required' }]);
  });

  it('leaves the newly opened message alone when a former reply ends', async (): Promise<void> => {
    const { store, api } = setup();
    await store.open('m1');
    const failure: Subject<never> = new Subject<never>();
    api.send.mockReturnValueOnce(failure);
    const sending: Promise<AdminMessage | null> = store.send(message, { subject: 'Re', body: 'x' });
    await store.open('m2');
    failure.error(new HttpErrorResponse({ status: 500 }));
    await sending;
    expect(store.sendError()).toBeNull();
  });

  it('keeps the open message ready to send while a reply to another one leaves', async (): Promise<void> => {
    const { store, api } = setup();
    await store.open('m2');
    const answer: Subject<{ reply: AdminReply; message: AdminMessage }> = new Subject();
    api.send.mockReturnValueOnce(answer);
    const sending: Promise<AdminMessage | null> = store.send(message, { subject: 'Re', body: 'x' });
    expect(store.sending()).toBe(false);
    answer.next({ reply: reply('queued'), message: { ...message, version: 2 } });
    await expect(sending).resolves.toMatchObject({ id: 'm1', version: 2 });
    expect(store.sending()).toBe(false);
    expect(store.replies()).toEqual([]);
  });

  it('queues a failed reply again and follows it', async (): Promise<void> => {
    const { store, api } = setup();
    await store.retry(reply('failed'));
    expect(api.retry).not.toHaveBeenCalled();
    api.list.mockReturnValueOnce(of(list(reply('sent', 'r0'), reply('failed'))));
    await store.open('m1');
    api.retry.mockReturnValueOnce(throwError((): Error => new HttpErrorResponse({ status: 409 })));
    await store.retry(reply('failed'));
    expect(store.retryCallState().error?.status).toBe(409);
    api.retry.mockReturnValueOnce(of(reply('queued')));
    await store.retry(reply('failed'));
    expect(store.replies().map((item): string => item.status)).toEqual(['sent', 'queued']);
    await vi.advanceTimersByTimeAsync(REPLY_REFRESH_MS);
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('stops reading when the page is destroyed', async (): Promise<void> => {
    const { store, api } = setup();
    api.list.mockReturnValueOnce(of(list(reply('queued')))).mockReturnValue(NEVER);
    await store.open('m1');
    TestBed.resetTestingModule();
    await vi.advanceTimersByTimeAsync(REPLY_REFRESH_MS * 2);
    expect(api.list).toHaveBeenCalledTimes(1);
  });
});

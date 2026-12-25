import { type HttpRequest, provideHttpClient } from '@angular/common/http';
import {
  type TestRequest,
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  AdminInboxStore,
  AdminMailStore,
  AdminRepliesStore,
  type AdminInboxStoreType,
  type AdminMessage,
  type AdminRepliesStoreType,
  type AdminReply,
} from '@vfortin/contact-web-data-access';
import { ConfirmDialogService, ToastService } from '@vfortin/ui';
import type { MockInstance } from 'vitest';
import { InboxConversationService } from '@internal/contact-web-feature-admin/lib/services/inbox-conversation/inbox-conversation.service';
import {
  MAILBOXES,
  VALUES,
  VISITOR,
  adminReply,
  template,
} from '@internal/contact-web-feature-admin/lib/testing/conversations';

/** Messages of the API. */
const MESSAGES: string = '/api/contact/admin/messages';

/** Second message of the list. */
const OTHER: AdminMessage = { ...VISITOR, id: 'm2', name: 'Hugo Lefèvre' };

/** Text typed for the first message. */
const TYPED: string = 'Bonjour Camille,\nvolontiers.';

/**
 * Interface Desk
 * @interface Desk
 *
 * @description
 * Service with the real stores over a simulated API, and with the questions and the toasts spied on.
 */
interface Desk {
  readonly service: InboxConversationService;
  readonly inbox: AdminInboxStoreType;
  readonly backend: HttpTestingController;
  readonly confirm: MockInstance<ConfirmDialogService['confirm']>;
  readonly success: MockInstance<ToastService['success']>;
  readonly warning: MockInstance<ToastService['warning']>;
  readonly error: MockInstance<ToastService['error']>;
}

/**
 * Function settle
 *
 * @description
 * Lets the answers and the effects settle, after a delay when one is given.
 *
 * @param {number} [delay] - Milliseconds that go by.
 *
 * @returns {Promise<void>} Completion.
 */
async function settle(delay: number = 0): Promise<void> {
  await vi.advanceTimersByTimeAsync(delay);
  TestBed.tick();
  await vi.advanceTimersByTimeAsync(0);
}

/**
 * Function isList
 *
 * @description
 * Matches the reading of the list.
 *
 * @param {HttpRequest<unknown>} request - Pending request.
 *
 * @returns {boolean} Whether it reads the list.
 */
const isList = (request: HttpRequest<unknown>): boolean =>
  request.method === 'GET' && request.url === MESSAGES;

/**
 * Function setup
 *
 * @description
 * Reads a list of two messages; every question is answered yes unless told otherwise.
 *
 * @returns {Promise<Desk>} Service and its surroundings.
 */
async function setup(): Promise<Desk> {
  TestBed.configureTestingModule({
    providers: [
      { provide: LOCALE_ID, useValue: 'fr' },
      provideHttpClient(),
      provideHttpClientTesting(),
      AdminInboxStore,
      AdminRepliesStore,
      AdminMailStore,
      InboxConversationService,
    ],
  });
  const toasts: ToastService = TestBed.inject<ToastService>(ToastService);
  const desk: Desk = {
    service: TestBed.inject<InboxConversationService>(InboxConversationService),
    inbox: TestBed.inject<AdminInboxStoreType>(AdminInboxStore),
    backend: TestBed.inject<HttpTestingController>(HttpTestingController),
    confirm: vi
      .spyOn(TestBed.inject<ConfirmDialogService>(ConfirmDialogService), 'confirm')
      .mockResolvedValue(true),
    success: vi.spyOn(toasts, 'success'),
    warning: vi.spyOn(toasts, 'warning'),
    error: vi.spyOn(toasts, 'error'),
  };
  void desk.inbox.load();
  desk.backend.expectOne(isList).flush({ member: [VISITOR, OTHER], totalItems: 2 });
  await settle();
  return desk;
}

/**
 * Function answerReplies
 *
 * @description
 * Answers the reading of the replies of a message.
 *
 * @param {Desk} desk - Service and its surroundings.
 * @param {string} id - Message.
 * @param {readonly AdminReply[]} replies - Its replies.
 *
 * @returns {Promise<void>} Completion.
 */
async function answerReplies(
  { backend }: Desk,
  id: string,
  ...replies: readonly AdminReply[]
): Promise<void> {
  backend
    .expectOne({ method: 'GET', url: `${MESSAGES}/${id}/replies` })
    .flush({ member: replies, variables: VALUES });
  await settle();
}

/**
 * Function answerMail
 *
 * @description
 * Answers the reading of the addresses and of the templates.
 *
 * @param {Desk} desk - Service and its surroundings.
 *
 * @returns {Promise<void>} Completion.
 */
async function answerMail({ backend }: Desk): Promise<void> {
  backend.expectOne('/api/contact/admin/mail/settings').flush(MAILBOXES);
  backend
    .expectOne('/api/contact/admin/mail/templates')
    .flush({ member: [template('call', 'Proposer un échange')] });
  await settle();
}

/**
 * Function open
 *
 * @description
 * Shows the first message, read with its replies and what a reply needs.
 *
 * @param {readonly AdminReply[]} replies - Its replies.
 *
 * @returns {Promise<Desk>} Service and its surroundings.
 */
async function open(...replies: readonly AdminReply[]): Promise<Desk> {
  const desk: Desk = await setup();
  desk.service.show(VISITOR.id);
  await settle(200);
  await answerReplies(desk, VISITOR.id, ...replies);
  await answerMail(desk);
  return desk;
}

/**
 * Function write
 *
 * @description
 * Starts a reply to the first message and types a text.
 *
 * @param {Desk} desk - Service and its surroundings.
 */
function write({ service }: Desk): void {
  service.compose(VISITOR);
  service.edit({ template: null, subject: 'Re: Un projet à construire', body: TYPED });
}

/**
 * Function posted
 *
 * @description
 * Pending sending of a reply to the first message.
 *
 * @param {Desk} desk - Service and its surroundings.
 *
 * @returns {TestRequest} Request.
 */
const posted = ({ backend }: Desk): TestRequest =>
  backend.expectOne({ method: 'POST', url: `${MESSAGES}/${VISITOR.id}/replies` });

/**
 * Function refuse
 *
 * @description
 * Refuses a request with a status.
 *
 * @param {TestRequest} request - Request.
 * @param {number} status - HTTP status.
 *
 * @returns {Promise<void>} Completion.
 */
async function refuse(request: TestRequest, status: number): Promise<void> {
  request.flush({ title: 'Refused', status }, { status, statusText: 'Refused' });
  await settle();
}

/** First message once answered. */
const ANSWERED: AdminMessage = {
  ...VISITOR,
  answeredAt: '2026-11-03T10:00:00.000Z',
  version: 3,
};

/** Reply that the service accepted for `TYPED`. */
const QUEUED: AdminReply = adminReply('r1', { body: TYPED, status: 'queued', sentAt: null });

describe('InboxConversationService', (): void => {
  beforeEach((): void => {
    vi.useFakeTimers();
  });

  afterEach((): void => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('reading', (): void => {
    it('reads nothing once the page is left', async (): Promise<void> => {
      const { service }: Desk = await setup();
      const read: MockInstance<AdminRepliesStoreType['open']> = vi.spyOn(
        TestBed.inject<AdminRepliesStoreType>(AdminRepliesStore),
        'open',
      );
      service.show(VISITOR.id);
      TestBed.resetTestingModule();
      await vi.advanceTimersByTimeAsync(1_000);
      expect(read).not.toHaveBeenCalled();
    });

    it('reads the replies of the message on which the reader stops, and what a reply needs once', async (): Promise<void> => {
      const desk: Desk = await setup();
      const { service, backend }: Desk = desk;
      service.show(VISITOR.id);
      expect(service.loading()).toBe(true);
      await settle(100);
      service.show(OTHER.id);
      await settle(100);
      backend.expectNone(`${MESSAGES}/${VISITOR.id}/replies`);
      await settle(100);
      await answerReplies(desk, OTHER.id, adminReply('r9'));
      await answerMail(desk);
      expect(service.loading()).toBe(false);
      expect(service.replies()).toHaveLength(1);
      expect(service.variables()).toEqual(VALUES);

      // The replies of the last message never stand under the next one.
      service.show(VISITOR.id);
      expect(service.replies()).toEqual([]);
      expect(service.variables()).toBeNull();
      await settle(200);
      await answerReplies(desk, VISITOR.id);
      service.show(null);
      await settle(200);
      expect(service.loading()).toBe(false);
      backend.verify();
    });

    it('reads again what could not be read', async (): Promise<void> => {
      const desk: Desk = await setup();
      const { service, backend }: Desk = desk;
      service.show(VISITOR.id);
      await settle(200);
      await refuse(backend.expectOne(`${MESSAGES}/${VISITOR.id}/replies`), 500);
      const templates: TestRequest = backend.expectOne('/api/contact/admin/mail/templates');
      await refuse(backend.expectOne('/api/contact/admin/mail/settings'), 500);
      expect(templates.cancelled).toBe(true);
      expect(service.failed()).toBe(true);

      service.reload();
      expect(service.failed()).toBe(false);
      await answerReplies(desk, VISITOR.id, adminReply('r1'));
      expect(service.replies()).toHaveLength(1);
      // Without a reply being written, the templates wait for one.
      backend.verify();
      service.compose(VISITOR);
      await answerMail(desk);
      backend.verify();
    });
  });

  describe('drafts', (): void => {
    it('starts with the subject of the message, even when it is known afterwards', async (): Promise<void> => {
      const desk: Desk = await setup();
      const { service }: Desk = desk;
      service.show(VISITOR.id);
      service.compose(VISITOR);
      service.edit({ template: null, subject: '', body: TYPED });
      expect(service.writing()?.subject).toBe('');
      await settle(200);
      await answerReplies(desk, VISITOR.id);
      expect(service.writing()).toEqual({
        template: null,
        subject: 'Re: Un projet à construire',
        body: TYPED,
      });

      // A subject typed before the reading stays.
      service.show(OTHER.id);
      service.compose(OTHER);
      service.edit({ template: null, subject: 'Votre devis', body: '' });
      await settle(200);
      await answerReplies(desk, OTHER.id);
      expect(service.writing()?.subject).toBe('Votre devis');
    });

    it('keeps the text of a message while another one is read, and marks it', async (): Promise<void> => {
      const desk: Desk = await open();
      const { service }: Desk = desk;
      service.compose(VISITOR);
      // Opened, not written: nothing to keep.
      expect(service.writing()).not.toBeNull();
      expect(service.drafts().size).toBe(0);
      expect(service.unsaved()).toBe(false);

      write(desk);
      service.show(OTHER.id);
      expect(service.writing()).toBeNull();
      expect([...service.drafts()]).toEqual([VISITOR.id]);
      expect(service.unsaved()).toBe(true);

      service.show(VISITOR.id);
      expect(service.writing()).toBeNull();
      service.compose(VISITOR);
      expect(service.writing()?.body).toBe(TYPED);
    });

    it('takes a changed subject alone for a draft', async (): Promise<void> => {
      const { service }: Desk = await open();
      service.compose(VISITOR);
      service.edit({ template: null, subject: 'Votre devis', body: ' ' });
      expect(service.drafts().size).toBe(1);
      service.edit({ template: null, subject: ' ', body: ' ' });
      expect(service.drafts().size).toBe(0);
    });

    it('asks before a text is thrown away, and closes an untouched reply at once', async (): Promise<void> => {
      const desk: Desk = await open();
      const { service, confirm }: Desk = desk;
      service.compose(VISITOR);
      await service.cancel(VISITOR);
      expect(confirm).not.toHaveBeenCalled();
      expect(service.writing()).toBeNull();

      write(desk);
      confirm.mockResolvedValueOnce(false);
      await service.cancel(VISITOR);
      expect(confirm).toHaveBeenLastCalledWith(
        expect.objectContaining({
          title: 'Abandonner cette réponse\u00a0?',
          description: 'Le texte écrit pour Camille Martin sera perdu.',
          tone: 'danger',
        }),
      );
      expect(service.writing()?.body).toBe(TYPED);
      await service.cancel(VISITOR);
      expect(service.writing()).toBeNull();
      expect(service.drafts().size).toBe(0);
    });
  });

  describe('sending', (): void => {
    it('sends the text against the version of the list, then marks the message as answered', async (): Promise<void> => {
      const desk: Desk = await open();
      const { service, inbox, success }: Desk = desk;
      service.compose(VISITOR);
      service.edit({ template: null, subject: ' Votre devis ', body: `${TYPED}\n\n` });
      void service.send(VISITOR);
      void service.send(VISITOR);
      expect(service.sending()).toBe(true);
      await settle();
      const request: TestRequest = posted(desk);
      expect(request.request.headers.get('if-match')).toBe('"2"');
      expect(request.request.body).toEqual({ subject: 'Votre devis', body: TYPED });

      request.flush({ reply: QUEUED, message: ANSWERED });
      await settle();
      expect(service.sending()).toBe(false);
      expect(service.writing()).toBeNull();
      expect(service.unsaved()).toBe(false);
      expect(service.replies()).toEqual([QUEUED]);
      expect(inbox.messages()[0]).toEqual(ANSWERED);
      expect(success).toHaveBeenCalledWith('Réponse envoyée.');
    });

    it('waits for the message to be marked as read, which changes the version it answers', async (): Promise<void> => {
      const desk: Desk = await open();
      const { service, inbox, backend }: Desk = desk;
      write(desk);
      void inbox.markRead(VISITOR);
      void service.send(VISITOR);
      await settle();
      backend.expectNone({ method: 'POST', url: `${MESSAGES}/${VISITOR.id}/replies` });
      backend.expectOne(`${MESSAGES}/${VISITOR.id}/read`).flush({ ...VISITOR, version: 7 });
      await settle();
      expect(posted(desk).request.headers.get('if-match')).toBe('"7"');
    });

    it('answers the version that the list brings after an archiving', async (): Promise<void> => {
      const desk: Desk = await open();
      const { service, inbox, backend }: Desk = desk;
      write(desk);
      void inbox.archive(VISITOR);
      void service.send(VISITOR);
      const archived: AdminMessage = { ...VISITOR, status: 'archived', version: 3 };
      backend.expectOne(`${MESSAGES}/${VISITOR.id}/archive`).flush(archived);
      await settle();
      backend.expectNone({ method: 'POST', url: `${MESSAGES}/${VISITOR.id}/replies` });
      backend.expectOne(isList).flush({ member: [archived, OTHER], totalItems: 2 });
      await settle();
      expect(posted(desk).request.headers.get('if-match')).toBe('"3"');
    });

    it('keeps the text of a refused reply and says why', async (): Promise<void> => {
      const desk: Desk = await open();
      const { service, error }: Desk = desk;
      write(desk);
      void service.send(VISITOR);
      await settle();
      await refuse(posted(desk), 429);
      expect(service.refusal()?.status).toBe(429);
      expect(service.writing()?.body).toBe(TYPED);
      expect(service.sending()).toBe(false);
      // The open form says it: no toast repeats it.
      expect(error).not.toHaveBeenCalled();
      // The refusal goes away with the reply.
      await service.cancel(VISITOR);
      expect(service.refusal()).toBeNull();
    });

    it('reads a message that changed again, then sends against its new version', async (): Promise<void> => {
      const desk: Desk = await open();
      const { service, backend }: Desk = desk;
      write(desk);
      void service.send(VISITOR);
      await settle();
      await refuse(posted(desk), 412);
      expect(service.sending()).toBe(true);
      backend
        .expectOne(isList)
        .flush({ member: [{ ...VISITOR, status: 'archived', version: 5 }, OTHER], totalItems: 2 });
      await answerReplies(desk, VISITOR.id);
      expect(service.sending()).toBe(false);
      expect(service.refusal()?.status).toBe(412);
      expect(service.writing()?.body).toBe(TYPED);

      void service.send(VISITOR);
      await settle();
      expect(posted(desk).request.headers.get('if-match')).toBe('"5"');
    });

    it('recognises a reply that had left although its answer was lost', async (): Promise<void> => {
      const desk: Desk = await open();
      const { service, backend, success }: Desk = desk;
      write(desk);
      void service.send(VISITOR);
      await settle();
      await refuse(posted(desk), 412);
      backend.expectOne(isList).flush({ member: [ANSWERED, OTHER], totalItems: 2 });
      await answerReplies(desk, VISITOR.id, QUEUED);
      expect(service.writing()).toBeNull();
      expect(service.drafts().size).toBe(0);
      expect(service.replies()).toEqual([QUEUED]);
      expect(success).toHaveBeenCalledWith('Réponse envoyée.');
    });

    it('says that a changed message left the list, and keeps its text', async (): Promise<void> => {
      const desk: Desk = await open();
      const { service, backend, warning }: Desk = desk;
      write(desk);
      void service.send(VISITOR);
      await settle();
      await refuse(posted(desk), 412);
      backend.expectOne(isList).flush({ member: [OTHER], totalItems: 1 });
      await answerReplies(desk, VISITOR.id);
      expect(warning).toHaveBeenCalledWith(
        'Le message de Camille Martin a changé et n’est plus dans cette liste.',
        { description: 'Votre texte est gardé avec son message.' },
      );
      expect([...service.drafts()]).toEqual([VISITOR.id]);
    });

    it('reports in a toast a reply that did not leave while another message was open', async (): Promise<void> => {
      const desk: Desk = await open();
      const { service, error }: Desk = desk;
      write(desk);
      void service.send(VISITOR);
      await settle();
      service.show(OTHER.id);
      await settle(200);
      await answerReplies(desk, OTHER.id);
      expect(service.sending()).toBe(false);
      await refuse(posted(desk), 500);
      expect(error).toHaveBeenCalledWith('La réponse à Camille Martin n’est pas partie.', {
        description: 'Votre texte est gardé avec son message.',
      });
      // The error is not the one of the message on screen.
      expect(service.refusal()).toBeNull();
      expect([...service.drafts()]).toEqual([VISITOR.id]);
    });

    it('still sends from the message opened while a reply waited to leave', async (): Promise<void> => {
      const desk: Desk = await open();
      const { service, inbox, backend, success }: Desk = desk;
      write(desk);
      void inbox.archive(VISITOR);
      void service.send(VISITOR);
      service.show(OTHER.id);
      await settle(200);
      await answerReplies(desk, OTHER.id);
      const archived: AdminMessage = { ...VISITOR, status: 'archived', version: 3 };
      backend.expectOne(`${MESSAGES}/${VISITOR.id}/archive`).flush(archived);
      await settle();
      backend.expectOne(isList).flush({ member: [archived, OTHER], totalItems: 2 });
      await settle();
      const first: TestRequest = posted(desk);

      // Neither while the first reply is on its way, nor once it has left.
      service.compose(OTHER);
      service.edit({ template: null, subject: 'Re: Votre atelier', body: 'Bonjour Hugo' });
      void service.send(OTHER);
      await settle();
      const second: TestRequest = backend.expectOne({
        method: 'POST',
        url: `${MESSAGES}/${OTHER.id}/replies`,
      });
      first.flush({ reply: QUEUED, message: ANSWERED });
      await settle();
      expect(success).toHaveBeenCalledTimes(1);
      await refuse(second, 429);
      expect(service.refusal()?.status).toBe(429);
      expect(service.writing()?.body).toBe('Bonjour Hugo');
    });
  });

  describe('a reply that failed', (): void => {
    /** Failed reply of the first message. */
    const failed: AdminReply = adminReply('r1', {
      status: 'failed',
      sentAt: null,
      failure: 'rejected',
    });

    it('leaves again at once', async (): Promise<void> => {
      const { service, backend, confirm }: Desk = await open(failed);
      void service.retry(VISITOR, failed);
      expect(service.retryingId()).toBe('r1');
      void service.retry(VISITOR, failed);
      backend
        .expectOne({ method: 'POST', url: `${MESSAGES}/${VISITOR.id}/replies/r1/retry` })
        .flush({ ...failed, status: 'queued', failure: null });
      await settle();
      expect(confirm).not.toHaveBeenCalled();
      expect(service.retryingId()).toBeNull();
      expect(service.replies()[0]?.status).toBe('queued');
    });

    it('asks first when it may have arrived already', async (): Promise<void> => {
      const uncertain: AdminReply = { ...failed, failure: 'uncertain' };
      const { service, backend, confirm }: Desk = await open(uncertain);
      confirm.mockResolvedValueOnce(false);
      await service.retry(VISITOR, uncertain);
      expect(confirm).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Envoyer cette réponse à nouveau\u00a0?',
          description:
            'L’envoi a été interrompu sans que l’on sache s’il a abouti. Camille Martin pourrait recevoir cette réponse deux fois.',
        }),
      );
      backend.verify();
      void service.retry(VISITOR, uncertain);
      await settle();
      backend.expectOne(`${MESSAGES}/${VISITOR.id}/replies/r1/retry`);
    });

    it('shows its actual state when it left meanwhile, and reports any other refusal', async (): Promise<void> => {
      const desk: Desk = await open(failed);
      const { service, backend, error }: Desk = desk;
      void service.retry(VISITOR, failed);
      await refuse(backend.expectOne(`${MESSAGES}/${VISITOR.id}/replies/r1/retry`), 409);
      await answerReplies(desk, VISITOR.id, adminReply('r1'));
      expect(service.replies()[0]?.status).toBe('sent');
      expect(error).not.toHaveBeenCalled();

      void service.retry(VISITOR, failed);
      await refuse(backend.expectOne(`${MESSAGES}/${VISITOR.id}/replies/r1/retry`), 500);
      expect(error).toHaveBeenCalledWith(
        'La réponse n’a pas été envoyée à nouveau.',
        expect.objectContaining({ description: expect.any(String) }),
      );
      expect(service.retryingId()).toBeNull();
    });
  });

  describe('leaving', (): void => {
    it('goes without a question when nothing is written', async (): Promise<void> => {
      const { service, confirm }: Desk = await open();
      service.compose(VISITOR);
      await expect(service.canLeave()).resolves.toBe(true);
      expect(confirm).not.toHaveBeenCalled();
    });

    it('names the visitors whose reply would be lost', async (): Promise<void> => {
      const desk: Desk = await open();
      const { service, confirm }: Desk = desk;
      write(desk);
      confirm.mockResolvedValue(false);
      await expect(service.canLeave()).resolves.toBe(false);
      expect(confirm).toHaveBeenLastCalledWith(
        expect.objectContaining({
          title: 'Quitter sans envoyer\u00a0?',
          description: 'Votre réponse à Camille Martin n’est pas envoyée. Elle sera perdue.',
        }),
      );
      service.show(OTHER.id);
      service.compose(OTHER);
      service.edit({ template: null, subject: '', body: 'Bonjour Hugo' });
      await service.canLeave();
      expect(confirm).toHaveBeenLastCalledWith(
        expect.objectContaining({
          description:
            'Vos réponses à Camille Martin et Hugo Lefèvre ne sont pas envoyées. Elles seront perdues.',
        }),
      );
    });

    it('waits for the reply that is leaving, then goes without a question', async (): Promise<void> => {
      const desk: Desk = await open();
      const { service, confirm }: Desk = desk;
      write(desk);
      void service.send(VISITOR);
      await settle();
      let left: boolean | null = null;
      void service.canLeave().then((answer: boolean): void => {
        left = answer;
      });
      await settle();
      expect(left).toBeNull();
      expect(service.unsaved()).toBe(true);
      posted(desk).flush({ reply: QUEUED, message: ANSWERED });
      await settle();
      expect(left).toBe(true);
      expect(confirm).not.toHaveBeenCalled();
    });
  });
});

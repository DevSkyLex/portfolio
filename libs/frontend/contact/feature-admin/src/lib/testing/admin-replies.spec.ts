import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import localeFr from '@angular/common/locales/fr';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { AdminMessage, AdminReply } from '@vfortin/contact-web-data-access';
import { ToastService } from '@vfortin/ui';
import type { MockInstance } from 'vitest';
import { ADMIN_CONTACT_ROUTES } from '@internal/contact-web-feature-admin/lib/admin-contact.routes';
import { INBOX_READ_DELAY_MS } from '@internal/contact-web-feature-admin/lib/constants/inbox-read.constants';
import {
  MAILBOXES,
  VALUES,
  VISITOR,
  adminReply,
  template,
} from '@internal/contact-web-feature-admin/lib/testing/conversations';

registerLocaleData(localeFr);

/** Messages of the API. */
const MESSAGES: string = '/api/contact/admin/messages';

/** Second message of the list. */
const OTHER: AdminMessage = { ...VISITOR, id: 'm2', name: 'Hugo Lefèvre' };

/** Text typed for the visitor. */
const TYPED: string = 'Bonjour Camille, volontiers.';

/**
 * Interface Inbox
 * @interface Inbox
 *
 * @description
 * Inbox opened through its route.
 */
interface Inbox {
  readonly backend: HttpTestingController;
  readonly root: HTMLElement;
  /** Lets the page settle, after a delay when one is given. */
  readonly settle: (delay?: number) => Promise<void>;
  /** Answers the reading of the replies of a message, once the reader has stopped on it. */
  readonly replies: (id: string, ...replies: readonly AdminReply[]) => Promise<void>;
}

/**
 * Function visit
 *
 * @description
 * Opens the inbox as the shell does and answers its list, the addresses and the templates.
 *
 * @param {readonly AdminMessage[]} messages - Messages of the list.
 *
 * @returns {Promise<Inbox>} Opened inbox.
 */
async function visit(...messages: readonly AdminMessage[]): Promise<Inbox> {
  TestBed.configureTestingModule({
    providers: [
      { provide: LOCALE_ID, useValue: 'fr' },
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([
        { path: 'admin/messages', children: ADMIN_CONTACT_ROUTES },
        { path: 'admin', children: [] },
      ]),
    ],
  });
  const backend: HttpTestingController =
    TestBed.inject<HttpTestingController>(HttpTestingController);
  const harness: RouterTestingHarness = await RouterTestingHarness.create('/admin/messages');
  const settle = async (delay: number = 0): Promise<void> => {
    await new Promise((resolve: (value: unknown) => void): unknown => setTimeout(resolve, delay));
    await harness.fixture.whenStable();
  };
  backend
    .expectOne((request): boolean => request.method === 'GET' && request.url === MESSAGES)
    .flush({ member: messages, totalItems: messages.length });
  await settle();
  return {
    backend,
    root: harness.routeNativeElement as HTMLElement,
    settle,
    replies: async (id: string, ...replies: readonly AdminReply[]): Promise<void> => {
      await settle(200);
      backend
        .expectOne({ method: 'GET', url: `${MESSAGES}/${id}/replies` })
        .flush({ member: replies, variables: VALUES });
      // Read once, with the first message.
      backend
        .match('/api/contact/admin/mail/settings')
        .forEach((request: TestRequest): void => request.flush(MAILBOXES));
      backend
        .match('/api/contact/admin/mail/templates')
        .forEach((request: TestRequest): void =>
          request.flush({ member: [template('call', 'Proposer un échange')] }),
        );
      await settle();
    },
  };
}

/**
 * Function element
 *
 * @description
 * First match in the document, overlays included.
 *
 * @param {string} selector - Part to find.
 *
 * @returns {T} The element.
 */
function element<T extends HTMLElement = HTMLElement>(selector: string): T {
  const found: T | null = document.querySelector<T>(selector);
  if (!found) throw new Error(`${selector} missing`);
  return found;
}

/**
 * Function text
 *
 * @description
 * Text of the first match, on one line.
 *
 * @param {string} selector - Part to read.
 *
 * @returns {string | undefined} Text, `undefined` without a match.
 */
const text = (selector: string): string | undefined =>
  document.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();

/**
 * Function button
 *
 * @description
 * Button of a part whose text starts with a label.
 *
 * @param {string} label - Label.
 * @param {string} [within] - Part that holds it.
 *
 * @returns {HTMLButtonElement} The button.
 */
function button(label: string, within: string = 'article'): HTMLButtonElement {
  const found: HTMLButtonElement | undefined = [
    ...element(within).querySelectorAll<HTMLButtonElement>('button'),
  ].find((candidate: HTMLButtonElement): boolean =>
    (candidate.getAttribute('aria-label') ?? candidate.textContent ?? '').trim().startsWith(label),
  );
  if (!found) throw new Error(`${label} missing`);
  return found;
}

/**
 * Function type
 *
 * @description
 * Writes the text of the reply as typing does.
 *
 * @param {string} value - Text.
 */
function type(value: string): void {
  const body: HTMLTextAreaElement = element<HTMLTextAreaElement>('#reply-body');
  body.focus();
  body.value = value;
  body.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * Function press
 *
 * @description
 * Presses a key where the focus is.
 *
 * @param {string} key - Key.
 * @param {KeyboardEventInit} [init] - Modifiers.
 *
 * @returns {boolean} Whether the page took the key.
 */
function press(key: string, init: KeyboardEventInit = {}): boolean {
  const event: KeyboardEvent = new KeyboardEvent('keydown', {
    key,
    // The overlays of the CDK read the code of the key.
    keyCode: key === 'Escape' ? 27 : 0,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  (document.activeElement ?? document.body).dispatchEvent(event);
  return event.defaultPrevented;
}

/**
 * Function row
 *
 * @description
 * Row of a message in the list.
 *
 * @param {string} id - Message.
 *
 * @returns {HTMLElement} Row.
 */
const row = (id: string): HTMLElement => element(`#message-${id}`);

/** Question open over the page. */
const DIALOG: string = '[data-slot="alert-dialog-content"]';

describe('AdminInboxPageComponent, answering', (): void => {
  afterEach((): void => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('answers in place with the keyboard alone, then marks the message in the list', async (): Promise<void> => {
    const { backend, settle, replies }: Inbox = await visit(VISITOR, OTHER);
    const success: MockInstance<ToastService['success']> = vi.spyOn(
      TestBed.inject<ToastService>(ToastService),
      'success',
    );
    await replies('m1');
    row('m1').focus();
    expect(press('r')).toBe(true);
    await settle();
    expect(document.activeElement?.id).toBe('reply-body');
    expect(element<HTMLInputElement>('#reply-subject').value).toBe('Re: Un projet à construire');
    expect(text('[data-slot="reply-route"]')).toBe('À Camille Martin, depuis bonjour@exemple.test');
    // The sending stands out of what scrolls, in the place of the answer.
    expect(button('Envoyer', '[data-slot="message-foot"]').getAttribute('form')).toBe('reply-form');

    // The letters of the shortcuts are letters again while a text is typed.
    for (const key of ['j', 'k', 'e', 'r']) expect(press(key)).toBe(false);
    element('#reply-subject').focus();
    expect(press('e')).toBe(false);
    expect(element('article').getAttribute('aria-label')).toBe('Message de Camille Martin');

    type(TYPED);
    expect(press('Enter', { ctrlKey: true })).toBe(true);
    await settle();
    expect(button('Envoi…', '[data-slot="message-foot"]').getAttribute('aria-disabled')).toBe(
      'true',
    );
    const sending: TestRequest = backend.expectOne({
      method: 'POST',
      url: `${MESSAGES}/m1/replies`,
    });
    expect(sending.request.body).toEqual({ subject: 'Re: Un projet à construire', body: TYPED });
    sending.flush({
      reply: adminReply('r1', { body: TYPED, status: 'queued', sentAt: null }),
      message: { ...VISITOR, answeredAt: '2026-11-03T10:00:00.000Z', version: 3 },
    });
    await settle();

    expect(document.querySelector('form')).toBeNull();
    expect(success).toHaveBeenCalledWith('Réponse envoyée.');
    expect(text('[data-slot="reply-text"]')).toBe(TYPED);
    expect(text('[data-slot="reply-status"]')).toBe('Envoi en cours');
    expect(row('m1').querySelector('[data-slot="answered-mark"]')).not.toBeNull();
    expect(row('m2').querySelector('[data-slot="answered-mark"]')).toBeNull();
    // The focus is back where the reply started, ready for J and K.
    expect(document.activeElement).toBe(button('Répondre'));
    expect(press('j')).toBe(true);
    await settle();
    expect(element('article').getAttribute('aria-label')).toBe('Message de Hugo Lefèvre');
  });

  it('shows the replies already sent between the message and its answer', async (): Promise<void> => {
    const { replies }: Inbox = await visit({ ...VISITOR, answeredAt: '2026-11-03T10:00:00.000Z' });
    await replies('m1', adminReply('r1'), adminReply('r2', { body: 'Une précision.' }));
    const parts: string[] = [
      ...element('article').querySelectorAll<HTMLElement>(
        '[data-slot="message-text"], [data-slot="reply-text"], [data-slot="message-foot"]',
      ),
    ].map((part: HTMLElement): string => part.dataset['slot'] ?? '');
    expect(parts).toEqual(['message-text', 'reply-text', 'reply-text', 'message-foot']);
  });

  it('answers an archived message', async (): Promise<void> => {
    const { settle, replies }: Inbox = await visit({ ...VISITOR, status: 'archived' });
    await replies('m1');
    button('Répondre').click();
    await settle();
    expect(document.activeElement?.id).toBe('reply-body');
  });

  it('keeps a text while another message is read, and marks its message', async (): Promise<void> => {
    const { settle, replies }: Inbox = await visit(VISITOR, OTHER);
    await replies('m1');
    button('Répondre').click();
    await settle();
    expect(row('m1').querySelector('[data-slot="draft-mark"]')).toBeNull();
    type(TYPED);
    await settle();
    expect(row('m1').querySelector('[data-slot="draft-mark"]')?.textContent).toBe('Brouillon');

    row('m2').click();
    await replies('m2');
    expect(document.querySelector('form')).toBeNull();
    expect(row('m1').querySelector('[data-slot="draft-mark"]')).not.toBeNull();
    row('m1').click();
    await replies('m1');
    button('Reprendre le brouillon').click();
    await settle();
    const body: HTMLTextAreaElement = element<HTMLTextAreaElement>('#reply-body');
    expect(body.value).toBe(TYPED);
    expect(document.activeElement).toBe(body);
    expect(body.selectionStart).toBe(TYPED.length);
  });

  it('asks before the page is left with a text, in the site and when the tab closes', async (): Promise<void> => {
    const { settle, replies }: Inbox = await visit(VISITOR);
    const router: Router = TestBed.inject<Router>(Router);
    const closing = (): boolean => {
      const event: Event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    await replies('m1');
    button('Répondre').click();
    await settle();
    expect(closing()).toBe(false);
    type(TYPED);
    await settle();
    expect(closing()).toBe(true);

    // The page is not stable while its navigation waits for the answer.
    let left: Promise<boolean> = router.navigateByUrl('/admin');
    await vi.waitFor((): void =>
      expect(text(DIALOG)).toContain(
        'Votre réponse à Camille Martin n’est pas envoyée. Elle sera perdue.',
      ),
    );
    button('Continuer la réponse', DIALOG).click();
    await expect(left).resolves.toBe(false);
    expect(element<HTMLTextAreaElement>('#reply-body').value).toBe(TYPED);

    left = router.navigateByUrl('/admin');
    await vi.waitFor((): void => button('Quitter', DIALOG).click());
    await expect(left).resolves.toBe(true);
    expect(router.url).toBe('/admin');
  });

  it.each([
    ['here', 204],
    ['elsewhere already', 404],
  ])(
    'says that the replies and the draft go with a message deleted %s',
    async (_, status: number): Promise<void> => {
      const answered: AdminMessage = { ...VISITOR, answeredAt: '2026-11-03T10:00:00.000Z' };
      const { backend, settle, replies }: Inbox = await visit(answered, OTHER);
      await replies('m1', adminReply('r1'));
      button('Répondre').click();
      await settle();
      type(TYPED);
      await settle();
      button('Supprimer').click();
      await settle();
      expect(text(DIALOG)).toContain(
        'Le message de Camille Martin et vos réponses seront effacés définitivement. Cette action ne peut pas être annulée. Votre brouillon sera perdu aussi.',
      );
      button('Supprimer', DIALOG).click();
      await settle();
      backend
        .expectOne({ method: 'DELETE', url: `${MESSAGES}/m1` })
        .flush(null, { status, statusText: '' });
      await settle();
      backend
        .expectOne((request): boolean => request.method === 'GET' && request.url === MESSAGES)
        .flush({ member: [OTHER], totalItems: 1 });
      await settle();
      // Nothing is left to lose.
      await expect(TestBed.inject<Router>(Router).navigateByUrl('/admin')).resolves.toBe(true);
    },
  );

  it('copies the address of the visitor, or gives it to copy by hand', async (): Promise<void> => {
    const { settle, replies }: Inbox = await visit(VISITOR);
    const toasts: ToastService = TestBed.inject<ToastService>(ToastService);
    const success: MockInstance<ToastService['success']> = vi.spyOn(toasts, 'success');
    const error: MockInstance<ToastService['error']> = vi.spyOn(toasts, 'error');
    const writeText: MockInstance<(value: string) => Promise<void>> = vi
      .fn<(value: string) => Promise<void>>()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('denied'));
    vi.stubGlobal('navigator', { ...window.navigator, clipboard: { writeText } });
    await replies('m1');
    const copy = async (): Promise<void> => {
      button('Autres actions').click();
      await settle();
      [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
        .find((item: HTMLElement): boolean => item.textContent?.trim() === 'Copier l’adresse')
        ?.click();
      await settle();
    };
    await copy();
    expect(writeText).toHaveBeenCalledWith('camille@exemple.test');
    expect(success).toHaveBeenCalledWith('Adresse copiée.');
    await copy();
    expect(error).toHaveBeenCalledWith('L’adresse n’a pas été copiée.', {
      description: 'camille@exemple.test',
    });
  });

  it('answers in the sheet of a phone, where Escape closes the menu first and the draft stays', async (): Promise<void> => {
    vi.stubGlobal('matchMedia', (media: string) => ({
      media,
      matches: media.includes('width'),
      addEventListener: (): void => undefined,
      removeEventListener: (): void => undefined,
    }));
    const { settle, replies }: Inbox = await visit(VISITOR, OTHER);
    const sheet = (): Element | null => document.querySelector('[data-slot="sheet-content"]');
    row('m1').click();
    await replies('m1', adminReply('r1'));
    expect(sheet()?.querySelector('[data-slot="reply-text"]')).not.toBeNull();
    button('Répondre').click();
    await settle();
    expect(document.activeElement?.id).toBe('reply-body');
    type(TYPED);

    button('Autres actions').click();
    await settle();
    expect(document.querySelector('[role="menu"]')).not.toBeNull();
    press('Escape');
    await settle();
    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(sheet()).not.toBeNull();
    expect(element<HTMLTextAreaElement>('#reply-body').value).toBe(TYPED);

    press('Escape');
    await vi.waitFor((): void => expect(sheet()).toBeNull());
    await settle();
    expect(row('m1').querySelector('[data-slot="draft-mark"]')).not.toBeNull();
  });

  it('archives only once the reply has left, against the version that it gives', async (): Promise<void> => {
    const { backend, settle, replies }: Inbox = await visit(VISITOR);
    await replies('m1');
    button('Répondre').click();
    await settle();
    type(TYPED);
    press('Enter', { ctrlKey: true });
    await settle();
    expect(button('Archiver').getAttribute('aria-disabled')).toBe('true');
    button('Archiver').click();
    row('m1').focus();
    expect(press('e')).toBe(false);
    backend.expectNone(`${MESSAGES}/m1/archive`);

    backend.expectOne({ method: 'POST', url: `${MESSAGES}/m1/replies` }).flush({
      reply: adminReply('r1', { body: TYPED }),
      message: { ...VISITOR, answeredAt: '2026-11-03T10:00:00.000Z', version: 3 },
    });
    await settle();
    expect(press('e')).toBe(true);
    await settle();
    const archiving: TestRequest = backend.expectOne(`${MESSAGES}/m1/archive`);
    expect(archiving.request.headers.get('if-match')).toBe('"3"');
  });

  it('gives the focus to the message then shown when a refused reply has lost its message', async (): Promise<void> => {
    const { backend, settle, replies }: Inbox = await visit(VISITOR, OTHER);
    await replies('m1');
    button('Répondre').click();
    await settle();
    type(TYPED);
    press('Enter', { ctrlKey: true });
    await settle();
    // Read in another tab meanwhile: the list of the unread messages no longer holds it.
    backend
      .expectOne({ method: 'POST', url: `${MESSAGES}/m1/replies` })
      .flush(
        { code: 'contact.version-mismatch' },
        { status: 412, statusText: 'Precondition Failed' },
      );
    await settle();
    backend
      .expectOne((request): boolean => request.method === 'GET' && request.url === MESSAGES)
      .flush({ member: [OTHER], totalItems: 1 });
    backend
      .expectOne({ method: 'GET', url: `${MESSAGES}/m1/replies` })
      .flush({ member: [], variables: VALUES });
    await settle();
    expect(element('article').getAttribute('aria-label')).toBe('Message de Hugo Lefèvre');
    expect(document.activeElement).toBe(row('m2'));
  });

  it('reports an archive whose answer comes after the inbox is left', async (): Promise<void> => {
    const { backend, settle, replies }: Inbox = await visit(VISITOR);
    await replies('m1');
    button('Archiver').click();
    await settle();
    await TestBed.inject<Router>(Router).navigateByUrl('/admin');
    backend
      .expectOne(`${MESSAGES}/m1/archive`)
      .flush({ ...VISITOR, status: 'archived', version: 3 });
    await settle();
    backend
      .expectOne((request): boolean => request.method === 'GET' && request.url === MESSAGES)
      .flush({ member: [OTHER], totalItems: 1 });
    await settle();
    expect(
      TestBed.inject<ToastService>(ToastService)
        .toasts()
        .map(({ message }): string => message),
    ).toEqual(['Message archivé.']);
  });

  it('does not mark as read a message whose reply is leaving, which does it', async (): Promise<void> => {
    const { backend, settle, replies }: Inbox = await visit({ ...VISITOR, status: 'received' });
    await replies('m1');
    button('Répondre').click();
    await settle();
    type(TYPED);
    press('Enter', { ctrlKey: true });
    await settle(INBOX_READ_DELAY_MS + 100);
    backend.expectOne({ method: 'POST', url: `${MESSAGES}/m1/replies` });
    backend.expectNone(`${MESSAGES}/m1/read`);
  });
});

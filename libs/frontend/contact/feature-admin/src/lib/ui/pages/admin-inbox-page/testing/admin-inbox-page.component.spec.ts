import type { AdminMessageStatus, AdminMessage } from '@vfortin/contact-web-data-access';

import { registerLocaleData } from '@angular/common';
import { type HttpRequest, provideHttpClient } from '@angular/common/http';
import {
  type TestRequest,
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import localeFr from '@angular/common/locales/fr';
import { type EnvironmentProviders, type Provider, LOCALE_ID } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { type MockInstance } from 'vitest';
import { ToastService } from '@vfortin/ui';

import { AdminInboxPageComponent } from '@internal/contact-web-feature-admin/lib/ui/pages/admin-inbox-page/admin-inbox-page.component';

/**
 * Constant message
 *
 * @description
 * Received job inquiry shown by the inbox page tests before its status is changed.
 *
 * @type {AdminMessage}
 */
const message: AdminMessage = {
  id: 'm1',
  name: 'Camille Martin',
  company: 'Atelier Nord',
  email: 'camille@exemple.fr',
  subject: 'job',
  message: 'Bonjour,\nnous recrutons.',
  locale: 'fr',
  status: 'received',
  receivedAt: '2026-11-02T10:00:00.000Z',
  purgeAt: '2029-11-02T10:00:00.000Z',
  answeredAt: null,
  version: 1,
};

/**
 * Function flush
 *
 * @description
 * Advances a timer turn so the inbox's asynchronous store updates can settle in the fixture.
 *
 * @returns {Promise<void>} Resolves on the next timer turn.
 */
const flush: () => Promise<unknown> = (): Promise<unknown> =>
  new Promise((resolve) => setTimeout(resolve));

// The French source build: dates and plurals follow its locale data.
registerLocaleData(localeFr);

/**
 * Constant PROVIDERS
 *
 * @description
 * French build locale, HTTP test backend and an empty router, whose root route carries the inbox
 * query parameters.
 */
const PROVIDERS: (EnvironmentProviders | Provider)[] = [
  { provide: LOCALE_ID, useValue: 'fr' },
  provideHttpClient(),
  provideHttpClientTesting(),
  provideRouter([]),
];

/**
 * Interface Page
 * @interface Page
 *
 * @description
 * Rendered inbox page with its HTTP backend and a helper settling the fixture.
 */
interface Page {
  // #region Properties
  /**
   * Property backend
   * @readonly
   *
   * @description
   * HTTP test backend.
   */
  readonly backend: HttpTestingController;

  /**
   * Property fixture
   * @readonly
   *
   * @description
   * Fixture of the page.
   */
  readonly fixture: ComponentFixture<AdminInboxPageComponent>;

  /**
   * Property root
   * @readonly
   *
   * @description
   * Page element.
   */
  readonly root: HTMLElement;

  /**
   * Property settle
   * @readonly
   *
   * @description
   * Lets the store and the router settle, then renders.
   */
  readonly settle: () => Promise<void>;
  // #endregion
}

/**
 * Function render
 *
 * @description
 * Creates the inbox page in the configured test module.
 *
 * @returns {Page} Page root, HTTP test backend and settle helper.
 */
function render(): Page {
  const backend: HttpTestingController =
    TestBed.inject<HttpTestingController>(HttpTestingController);
  const fixture: ComponentFixture<AdminInboxPageComponent> =
    TestBed.createComponent(AdminInboxPageComponent);
  const settle: () => Promise<void> = async (): Promise<void> => {
    await flush();
    await fixture.whenStable();
  };
  return { backend, fixture, root: fixture.nativeElement as HTMLElement, settle };
}

/**
 * Function setup
 *
 * @description
 * Renders the inbox page on a bare URL.
 *
 * @returns {Page} Page root, HTTP test backend and settle helper.
 */
function setup(): Page {
  TestBed.configureTestingModule({ providers: PROVIDERS });
  return render();
}

/**
 * Function setupAt
 *
 * @description
 * Navigates to a URL first, as a reload or Back does, then renders the inbox page there.
 *
 * @param {string} url - URL with the inbox query parameters.
 *
 * @returns {Promise<Page>} Page root, HTTP test backend and settle helper.
 */
async function setupAt(url: string): Promise<Page> {
  TestBed.configureTestingModule({ providers: PROVIDERS });
  await TestBed.inject<Router>(Router).navigateByUrl(url);
  return render();
}

/**
 * Function list
 *
 * @description
 * Matches the inbox collection request for a status filter and a page.
 *
 * @param {string | null} status - Expected status filter, `null` when omitted.
 * @param {number} page - Expected one-based page.
 *
 * @returns Request matcher for `HttpTestingController`.
 */
const list: (status: string | null, page?: number) => (request: HttpRequest<unknown>) => boolean =
  (status: string | null, page = 1): ((request: HttpRequest<unknown>) => boolean) =>
  (request: HttpRequest<unknown>) =>
    request.url === '/api/contact/admin/messages' &&
    request.params.get('status') === status &&
    request.params.get('page') === String(page) &&
    request.params.get('pageSize') === '20';

/**
 * Function count
 *
 * @description
 * Matches the one-row request counting the messages of every status for the heading.
 *
 * @param {HttpRequest<unknown>} request - Pending request.
 *
 * @returns {boolean} Whether it is the overall count.
 */
const count: (request: HttpRequest<unknown>) => boolean = (request: HttpRequest<unknown>) =>
  request.url === '/api/contact/admin/messages' &&
  !request.params.has('status') &&
  request.params.get('pageSize') === '1';

/**
 * Interface ToastSpies
 * @interface ToastSpies
 *
 * @description
 * Spies on the toast kinds the inbox reports its write outcomes with.
 */
interface ToastSpies {
  // #region Properties
  /**
   * Property success
   * @readonly
   *
   * @description
   * Spy on `ToastService.success`.
   */
  readonly success: MockInstance<ToastService['success']>;

  /**
   * Property warning
   * @readonly
   *
   * @description
   * Spy on `ToastService.warning`.
   */
  readonly warning: MockInstance<ToastService['warning']>;

  /**
   * Property error
   * @readonly
   *
   * @description
   * Spy on `ToastService.error`.
   */
  readonly error: MockInstance<ToastService['error']>;
  // #endregion
}

/**
 * Function spyToasts
 *
 * @description
 * Spies on the root toast service of the current test injector.
 *
 * @returns {ToastSpies} Success, warning and error spies.
 */
function spyToasts(): ToastSpies {
  const toasts: ToastService = TestBed.inject<ToastService>(ToastService);
  return {
    success: vi.spyOn(toasts, 'success'),
    warning: vi.spyOn(toasts, 'warning'),
    error: vi.spyOn(toasts, 'error'),
  };
}

/**
 * Interface FakeMediaQuery
 * @interface FakeMediaQuery
 *
 * @description
 * Narrow layout query answered by the stubbed `matchMedia`, with the listener the page registered.
 */
interface FakeMediaQuery {
  // #region Properties
  /**
   * Property listener
   *
   * @description
   * Change listener registered by the page, `null` once removed.
   *
   * @type {((event: { matches: boolean }) => void) | null}
   */
  listener: ((event: { matches: boolean }) => void) | null;
  // #endregion
}

/**
 * Function stubNarrow
 *
 * @description
 * Replaces `matchMedia` with a narrow-window query whose change listener can be fired.
 *
 * @returns {FakeMediaQuery} Query state shared with the stub.
 */
function stubNarrow(): FakeMediaQuery {
  const query: FakeMediaQuery = { listener: null };
  vi.stubGlobal('matchMedia', (media: string) => ({
    media,
    matches: true,
    addEventListener: (_: string, callback: (event: { matches: boolean }) => void): void => {
      // The motion of the site follows a query of its own.
      if (media.includes('width')) query.listener = callback;
    },
    removeEventListener: (): void => {
      if (media.includes('width')) query.listener = null;
    },
  }));
  return query;
}

/**
 * Function press
 *
 * @description
 * Dispatches a cancelable key press that bubbles up to the window.
 *
 * @param {string} key - Produced key.
 * @param {KeyboardEventInit} init - Modifiers.
 * @param {EventTarget} target - Element the key is typed in.
 *
 * @returns {KeyboardEvent} The dispatched event.
 */
function press(
  key: string,
  init: KeyboardEventInit = {},
  target: EventTarget = window,
): KeyboardEvent {
  const event: KeyboardEvent = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

/**
 * Function measureGroup
 *
 * @description
 * Gives the resizable group a measured width; every other element measures 0 as in jsdom.
 *
 * @param {number} width - Group width in pixels.
 */
function measureGroup(width: number): void {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ): DOMRect {
    return this.getAttribute('data-slot') === 'resizable-panel-group'
      ? new DOMRect(0, 0, width, 900)
      : new DOMRect(0, 0, 0, 0);
  });
}

/**
 * Function details
 *
 * @description
 * Text of the details block under the message on screen, in the reading pane or in the sheet.
 *
 * @returns {string | undefined} Normalized text, `undefined` without a message.
 */
function details(): string | undefined {
  return document
    .querySelector('article [data-slot="message-details"]')
    ?.textContent?.replace(/\s+/g, ' ')
    .trim();
}

describe('AdminInboxPageComponent', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('opens the list at its stored width in pixels beside the reading pane', async () => {
    localStorage.setItem('portfolio.admin.layout.inbox', '400');
    measureGroup(1440);
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    backend.expectOne(list(null)).flush({ member: [message], totalItems: 1 });
    await settle();
    const [listPane, readingPane] = [...root.querySelectorAll<HTMLElement>('[uiResizablePanel]')];
    const handle: HTMLElement | null = root.querySelector('ui-resizable-handle');
    expect(Number.parseFloat(listPane?.style.flex ?? '')).toBeCloseTo((400 / 1440) * 100, 5);
    expect(Number.parseFloat(readingPane?.style.flex ?? '')).toBeCloseTo((1040 / 1440) * 100, 5);
    expect(listPane?.querySelector('ul[aria-label="Tous les messages"]')).not.toBeNull();
    expect(readingPane?.querySelector('article')?.getAttribute('aria-label')).toBe(
      'Message de Camille Martin',
    );
    // Beside the list the message is current, and no box holds the panes.
    expect(listPane?.querySelector('li button')?.getAttribute('aria-current')).toBe('true');
    expect(root.querySelector('[data-slot="tile"]')).toBeNull();
    // A pane has no padding of its own, which its flex basis would add to the split.
    for (const pane of [listPane, readingPane])
      expect(pane?.className).not.toMatch(/(^|\s)p[xytbse]?-/);
    expect(handle?.getAttribute('role')).toBe('separator');
    expect(handle?.getAttribute('aria-label')).toBe('Redimensionner la liste des messages');
    expect(handle?.getAttribute('aria-valuenow')).toBe('28');
    // The list's 320 to 560 px bounds decide the reachable range at 1440 px.
    expect(handle?.getAttribute('aria-valuemin')).toBe('22');
    expect(handle?.getAttribute('aria-valuemax')).toBe('39');
    // A plain hairline between the panes, which keeps its colour at rest.
    expect(handle?.classList).toContain('w-px');
    expect(handle?.classList).toContain('bg-border');
    expect(handle?.classList).not.toContain('bg-transparent');
  });

  it('falls back to 380 px for a percentage layout stored before or an out-of-bounds width', async () => {
    localStorage.setItem('portfolio.admin.layout.inbox', '[40,60]');
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    backend.expectOne(list(null)).flush({ member: [message], totalItems: 1 });
    await settle();
    // Not measured (jsdom): the default lays out as a fixed basis.
    expect(root.querySelector<HTMLElement>('[uiResizablePanel]')?.style.flex).toBe('0 0 380px');
  });

  it('resizes the list by 16 px steps without moving through it, and remembers it', async () => {
    measureGroup(1440);
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    backend
      .expectOne(list(null))
      .flush({ member: [message, { ...message, id: 'm2', name: 'Hugo Lefèvre' }], totalItems: 2 });
    await settle();
    const handle: HTMLElement | null = root.querySelector('ui-resizable-handle');
    expect(press('ArrowLeft', {}, handle ?? window).defaultPrevented).toBe(true);
    await settle();
    expect(localStorage.getItem('portfolio.admin.layout.inbox')).toBe('364');
    expect(root.querySelector('article')?.getAttribute('aria-label')).toBe(
      'Message de Camille Martin',
    );

    handle?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await settle();
    expect(localStorage.getItem('portfolio.admin.layout.inbox')).toBe('380');
  });

  it('opens on every message and marks the one shown read after the reading delay, in place', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    const toasts: ToastSpies = spyToasts();
    const first: TestRequest = backend.expectOne(list(null));
    expect(first.request.params.has('status')).toBe(false);
    first.flush({ member: [message], totalItems: 1, view: { page: 1, pageSize: 20 } });
    await settle();
    expect(root.textContent).toContain('Camille Martin');
    expect(root.textContent).toContain('Une offre de poste');
    // Marked read by being shown: no button for it.
    expect(
      [...root.querySelectorAll('button')].some((b) => b.textContent?.includes('Marquer comme lu')),
    ).toBe(false);

    await vi.advanceTimersByTimeAsync(900);
    backend.expectNone('/api/contact/admin/messages/m1/read');
    await vi.advanceTimersByTimeAsync(100);
    const call: TestRequest = backend.expectOne('/api/contact/admin/messages/m1/read');
    expect(call.request.method).toBe('POST');
    expect(call.request.headers.get('if-match')).toBe('"1"');
    call.flush({ ...message, status: 'read', version: 2 });
    await settle();
    // "Tous" keeps the message, with its new status, and does not reload.
    backend.expectNone(list(null));
    expect(root.querySelectorAll('li')).toHaveLength(1);
    expect(root.querySelector('li')?.textContent).not.toContain('Non lu');
    expect(details()).toContain('Message lu.');
    expect(toasts.success).not.toHaveBeenCalled();
    expect(toasts.error).not.toHaveBeenCalled();
    // Once per message.
    await vi.advanceTimersByTimeAsync(2000);
    backend.expectNone('/api/contact/admin/messages/m1/read');
  });

  it('keeps the focus on an action while the message is marked read, and ignores its press', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    document.body.append(root);
    backend.expectOne(list(null)).flush({ member: [message], totalItems: 1 });
    await settle();
    const action = (label: string): HTMLButtonElement | undefined =>
      [...root.querySelectorAll<HTMLButtonElement>('article button')].find((b) =>
        b.textContent?.includes(label),
      );
    action('Archiver')?.focus();
    await vi.advanceTimersByTimeAsync(1000);
    await settle();
    const read: TestRequest = backend.expectOne('/api/contact/admin/messages/m1/read');
    for (const label of ['Archiver', 'Supprimer']) {
      expect(action(label)?.disabled).toBe(false);
      expect(action(label)?.getAttribute('aria-disabled')).toBe('true');
      action(label)?.click();
    }
    await settle();
    expect(document.activeElement).toBe(action('Archiver'));
    backend.expectNone('/api/contact/admin/messages/m1/archive');
    expect(document.querySelector('[data-slot="alert-dialog-content"]')).toBeNull();

    read.flush({ ...message, status: 'read', version: 2 });
    await settle();
    expect(document.activeElement).toBe(action('Archiver'));
    expect(action('Archiver')?.hasAttribute('aria-disabled')).toBe(false);
    action('Archiver')?.click();
    const archive: TestRequest = backend.expectOne('/api/contact/admin/messages/m1/archive');
    expect(archive.request.headers.get('if-match')).toBe('"2"');
    root.remove();
  });

  it('returns to the place of a deleted message that was marked read behind the confirmation', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    stubNarrow();
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    document.body.append(root);
    const second: AdminMessage = { ...message, id: 'm2', name: 'Hugo Lefèvre' };
    const third: AdminMessage = { ...message, id: 'm3', name: 'Nora Petit' };
    backend.expectOne(list(null)).flush({ member: [message, second, third], totalItems: 3 });
    await settle();
    root.querySelector<HTMLButtonElement>('#message-m2')?.click();
    await settle();
    const remove: HTMLButtonElement | undefined = [
      ...document.querySelectorAll<HTMLButtonElement>('[data-slot="sheet-content"] button'),
    ].find((b) => b.textContent?.includes('Supprimer'));
    remove?.focus();
    remove?.click();
    await settle();
    await vi.advanceTimersByTimeAsync(1000);
    backend
      .expectOne('/api/contact/admin/messages/m2/read')
      .flush({ ...second, status: 'read', version: 2 });
    await settle();
    [...document.querySelectorAll<HTMLButtonElement>('[data-slot="alert-dialog-content"] button')]
      .find((b) => b.textContent?.trim() === 'Supprimer')
      ?.click();
    await settle();
    backend
      .expectOne('/api/contact/admin/messages/m2')
      .flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    backend.expectOne(list(null)).flush({ member: [message, third], totalItems: 2 });
    await settle();
    expect(document.activeElement?.id).toBe('message-m3');
    root.remove();
  });

  it('marks nothing while J and K pass over messages faster than the reading delay', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    const second: AdminMessage = { ...message, id: 'm2', name: 'Hugo Lefèvre' };
    const read: AdminMessage = { ...message, id: 'm3', name: 'Inès Roy', status: 'read' };
    backend.expectOne(list(null)).flush({ member: [message, second, read], totalItems: 3 });
    await settle();
    await vi.advanceTimersByTimeAsync(600);
    press('j');
    await settle();
    await vi.advanceTimersByTimeAsync(600);
    backend.expectNone((r) => r.url.endsWith('/read'));
    press('j');
    await settle();
    // A message already read is never sent again.
    await vi.advanceTimersByTimeAsync(2000);
    backend.expectNone((r) => r.url.endsWith('/read'));
    press('k');
    await settle();
    await vi.advanceTimersByTimeAsync(1000);
    expect(root.querySelector('article')?.getAttribute('aria-label')).toBe(
      'Message de Hugo Lefèvre',
    );
    backend.expectOne('/api/contact/admin/messages/m2/read');
    backend.expectNone('/api/contact/admin/messages/m1/read');
  });

  it('keeps a message read on "Non lus" under the reader until another one opens', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { backend, root, settle }: Page = await setupAt('/?status=received');
    const second: AdminMessage = { ...message, id: 'm2', name: 'Hugo Lefèvre' };
    backend.expectOne(list('received')).flush({ member: [message, second], totalItems: 2 });
    backend.expectOne(count).flush({ member: [message], totalItems: 5 });
    await settle();
    const unread: () => string | undefined = (): string | undefined =>
      root.querySelector('ui-page-header [data-slot="count-badge"]')?.textContent?.trim();
    expect(unread()).toBe('2 non lus');

    await vi.advanceTimersByTimeAsync(1000);
    backend
      .expectOne('/api/contact/admin/messages/m1/read')
      .flush({ ...message, status: 'read', version: 2 });
    await settle();
    backend.expectNone(list('received'));
    expect(root.querySelectorAll('li')).toHaveLength(2);
    expect(root.querySelector('article')?.getAttribute('aria-label')).toBe(
      'Message de Camille Martin',
    );
    // The tab counts the rows still unread, not the stale list total.
    expect(unread()).toBe('1 non lus');

    press('j');
    await settle();
    backend.expectOne(list('received')).flush({ member: [second], totalItems: 1 });
    await settle();
    expect(root.querySelectorAll('li')).toHaveLength(1);
    expect(root.querySelector('article')?.getAttribute('aria-label')).toBe(
      'Message de Hugo Lefèvre',
    );
    expect(unread()).toBe('1 non lus');
  });

  it('opens the first message, then the one picked in the list', async () => {
    TestBed.configureTestingModule({
      providers: PROVIDERS,
    });
    const backend: HttpTestingController =
      TestBed.inject<HttpTestingController>(HttpTestingController);
    const fixture: ComponentFixture<AdminInboxPageComponent> =
      TestBed.createComponent(AdminInboxPageComponent);
    backend.expectOne(list(null)).flush({
      member: [
        message,
        { ...message, id: 'm2', name: '  léa  ', company: null, status: 'read', locale: 'en' },
      ],
      totalItems: 2,
      view: { page: 1, pageSize: 20 },
    });
    await flush();
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const [first, second]: HTMLLIElement[] = [...root.querySelectorAll('li')];
    expect(first?.textContent).toContain('Non lu');
    expect(second?.textContent).not.toContain('Non lu');
    const pane: () => HTMLElement | null = (): HTMLElement | null => root.querySelector('article');
    const initials: () => string | undefined = (): string | undefined =>
      pane()?.querySelector('[data-slot="avatar"]')?.textContent?.trim();
    expect(pane()?.getAttribute('aria-label')).toBe('Message de Camille Martin');
    expect(initials()).toBe('CM');
    expect(details()).toContain('Message non lu. Écrit en français.');

    second?.querySelector('button')?.click();
    await fixture.whenStable();
    expect(second?.querySelector('button')?.getAttribute('aria-current')).toBe('true');
    expect(pane()?.getAttribute('aria-label')).toBe('Message de   léa  ');
    expect(initials()).toBe('L');
    expect(details()).toContain('Message lu. Écrit en anglais.');
  });

  it('deletes a message only once the deletion is confirmed in the dialog', async () => {
    TestBed.configureTestingModule({
      providers: PROVIDERS,
    });
    const backend: HttpTestingController =
      TestBed.inject<HttpTestingController>(HttpTestingController);
    const fixture: ComponentFixture<AdminInboxPageComponent> =
      TestBed.createComponent(AdminInboxPageComponent);
    const toasts: ToastSpies = spyToasts();
    backend
      .expectOne(list(null))
      .flush({ member: [message], totalItems: 1, view: { page: 1, pageSize: 20 } });
    await flush();
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const remove: HTMLButtonElement | undefined = [...root.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Supprimer'),
    );
    const dialog: () => Element | null = (): Element | null =>
      document.querySelector('[data-slot="alert-dialog-content"]');
    const answer: (label: string) => Promise<void> = async (label: string): Promise<void> => {
      [...(dialog()?.querySelectorAll('button') ?? [])]
        // The cancelling button also holds the Escape key cap.
        .find((b) => b.textContent?.trim().startsWith(label))
        ?.click();
      await flush();
      await fixture.whenStable();
    };

    remove?.click();
    await fixture.whenStable();
    expect(dialog()?.textContent).toContain(
      'Le message de Camille Martin sera effacé définitivement.',
    );
    await answer('Annuler');
    expect(dialog()).toBeNull();
    backend.expectNone('/api/contact/admin/messages/m1');
    expect(toasts.success).not.toHaveBeenCalled();

    remove?.click();
    await fixture.whenStable();
    await answer('Supprimer');
    const call: TestRequest = backend.expectOne('/api/contact/admin/messages/m1');
    expect(call.request.method).toBe('DELETE');
    call.flush(null, { status: 204, statusText: 'No Content' });
    await flush();
    backend
      .expectOne(list(null))
      .flush({ member: [], totalItems: 0, view: { page: 1, pageSize: 20 } });
    await flush();
    expect(toasts.success).toHaveBeenCalledWith('Message supprimé.');
  });

  it('moves through the list and acts on the open message from the keyboard', async () => {
    TestBed.configureTestingModule({
      providers: PROVIDERS,
    });
    const backend: HttpTestingController =
      TestBed.inject<HttpTestingController>(HttpTestingController);
    const fixture: ComponentFixture<AdminInboxPageComponent> =
      TestBed.createComponent(AdminInboxPageComponent);
    const toasts: ToastSpies = spyToasts();
    const second: AdminMessage = { ...message, id: 'm2', name: 'Hugo Lefèvre' };
    const page: (messages: AdminMessage[]) => {
      member: AdminMessage[];
      totalItems: number;
      view: { page: number; pageSize: number };
    } = (
      messages: AdminMessage[],
    ): {
      member: AdminMessage[];
      totalItems: number;
      view: { page: number; pageSize: number };
    } => ({
      member: messages,
      totalItems: messages.length,
      view: { page: 1, pageSize: 20 },
    });
    backend.expectOne(list(null)).flush(page([message, second]));
    await flush();
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const open: () => string | null | undefined = (): string | null | undefined =>
      root.querySelector('article')?.getAttribute('aria-label');

    expect(press('j').defaultPrevented).toBe(true);
    await fixture.whenStable();
    expect(open()).toBe('Message de Hugo Lefèvre');
    expect(document.activeElement?.id).toBe('message-m2');
    press('ArrowDown');
    await fixture.whenStable();
    expect(open()).toBe('Message de Hugo Lefèvre');
    press('k');
    await fixture.whenStable();
    expect(open()).toBe('Message de Camille Martin');

    expect(press('j', { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(press('x').defaultPrevented).toBe(false);
    const field: HTMLInputElement = document.body.appendChild(document.createElement('input'));
    expect(press('j', {}, field).defaultPrevented).toBe(false);
    field.remove();
    const dialog: HTMLElement = document.body.appendChild(document.createElement('div'));
    dialog.setAttribute('role', 'dialog');
    const inside: HTMLButtonElement = dialog.appendChild(document.createElement('button'));
    expect(press('j', {}, inside).defaultPrevented).toBe(false);
    dialog.remove();
    backend.expectNone((r) => !count(r));

    // R answers, and does not mark as read: showing the message does.
    expect(press('r').defaultPrevented).toBe(true);
    await fixture.whenStable();
    expect(document.activeElement?.id).toBe('reply-body');
    backend.expectNone('/api/contact/admin/messages/m1/read');
    press('e');
    const archive: TestRequest = backend.expectOne('/api/contact/admin/messages/m1/archive');
    expect(archive.request.headers.get('if-match')).toBe('"1"');
    archive.flush({ ...message, status: 'archived', version: 2 });
    await flush();
    backend.expectOne(list(null)).flush(page([second]));
    await flush();
    expect(toasts.success).toHaveBeenLastCalledWith('Message archivé.');
  });

  it('filters by status with the page header tabs, keeping one tab selected', async () => {
    const { backend, fixture, root, settle }: ReturnType<typeof setup> = setup();
    fixture.detectChanges();
    expect(root.querySelector('[role="status"]')?.textContent).toContain('Chargement…');
    // Three rows of three lines at the width of the list, without a box beside them.
    const loading: HTMLElement | null = root.querySelector('[data-slot="inbox-loading"]');
    expect(loading?.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(9);
    expect(loading?.style.maxWidth).toBe('380px');
    expect(root.querySelector('[data-slot="tile"]')).toBeNull();
    backend
      .expectOne(list(null))
      .flush({ member: [{ ...message, status: 'archived' }], totalItems: 1 });
    await settle();
    // The default tab lists every status: its total is the heading figure, without a count request.
    backend.expectNone(count);
    // One header holds the heading and the filters; the page draws no bar of its own.
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(root.querySelector('[data-slot="inbox-loading"]')).toBeNull();
    expect(root.querySelector('ui-page-header h1')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Messages 1 message',
    );
    const tablist: HTMLElement | null = root.querySelector('ui-page-header [role="tablist"]');
    expect(tablist?.getAttribute('aria-label')).toBe('Filtrer par statut');
    const filters: () => HTMLButtonElement[] = (): HTMLButtonElement[] => [
      ...root.querySelectorAll<HTMLButtonElement>('ui-page-header [role="tab"]'),
    ];
    const selected: () => string | undefined = (): string | undefined =>
      filters()
        .find((b) => b.getAttribute('aria-selected') === 'true')
        ?.textContent?.trim();
    expect(filters().map((b) => b.textContent?.trim())).toEqual([
      'Tous',
      'Non lus',
      'Lus',
      'Archivés',
    ]);
    // The words are enough: no icon in the tabs.
    expect(root.querySelector('ui-page-header [role="tab"] ng-icon')).toBeNull();
    expect(selected()).toBe('Tous');
    const panel: () => HTMLElement | null = (): HTMLElement | null =>
      root.querySelector('[role="tabpanel"]');
    expect(panel()?.getAttribute('aria-labelledby')).toBe(filters()[0]?.id);
    expect(root.querySelector('ul')?.getAttribute('aria-label')).toBe('Tous les messages');
    expect(details()).toContain('Message archivé.');
    const router: Router = TestBed.inject<Router>(Router);
    expect(router.url).toBe('/');

    filters()[1]?.click();
    await settle();
    backend.expectOne(list('received')).flush({ member: [], totalItems: 0 });
    await settle();
    expect(selected()).toBe('Non lus');
    // The tab goes to the URL in place of the current entry; the overall count is already known.
    expect(router.url).toBe('/?status=received');
    backend.expectNone(count);
    expect(root.querySelector('ui-page-header h1')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Messages 1 message',
    );
    expect(panel()?.getAttribute('aria-labelledby')).toBe(filters()[1]?.id);
    expect(panel()?.querySelector('[data-slot="empty"]')?.textContent).toContain(
      'Aucun message non lu',
    );

    filters()[1]?.click();
    await settle();
    expect(selected()).toBe('Non lus');
    backend.expectNone((r) => !count(r));

    // Back to the default tab: the parameter leaves the URL.
    filters()[0]?.click();
    await settle();
    backend.expectOne(list(null)).flush({ member: [], totalItems: 0 });
    await settle();
    expect(selected()).toBe('Tous');
    expect(router.url).toBe('/');
  });

  it('leaves the keys of an open menu, and the arrows of the tabs, to them', async () => {
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    const second: AdminMessage = { ...message, id: 'm2', name: 'Hugo Lefèvre' };
    backend.expectOne(list(null)).flush({ member: [message, second], totalItems: 2 });
    await settle();
    const open: () => string | null | undefined = (): string | null | undefined =>
      root.querySelector('article')?.getAttribute('aria-label');
    // The language menu of the sidebar: « e » is its type-ahead for « English ».
    const menu: HTMLElement = document.body.appendChild(document.createElement('div'));
    menu.setAttribute('role', 'menu');
    const item: HTMLButtonElement = menu.appendChild(document.createElement('button'));
    item.focus();
    for (const key of ['e', 'j', 'k', 'ArrowDown', 'ArrowUp'])
      expect(press(key, {}, item).defaultPrevented).toBe(false);
    menu.setAttribute('role', 'listbox');
    expect(press('ArrowDown', {}, item).defaultPrevented).toBe(false);
    // A key that a widget has already handled is not a shortcut either.
    menu.removeAttribute('role');
    menu.addEventListener('keydown', (event: KeyboardEvent): void => event.preventDefault());
    press('ArrowDown', {}, item);
    await settle();
    expect(open()).toBe('Message de Camille Martin');
    expect(document.activeElement).toBe(item);
    backend.expectNone('/api/contact/admin/messages/m1/archive');
    menu.remove();

    const tab: HTMLButtonElement | null = root.querySelector('ui-page-header [role="tab"]');
    tab?.focus();
    press('ArrowDown', {}, tab ?? window);
    await settle();
    expect(document.activeElement).toBe(tab);
    expect(open()).toBe('Message de Camille Martin');
    // The letters still work after a click on a tab, which keeps the focus.
    press('j', {}, tab ?? window);
    await settle();
    expect(open()).toBe('Message de Hugo Lefèvre');
  });

  it('gives the focus to the message then shown after an archive or a deletion, to the panel at the end', async () => {
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    document.body.append(root);
    const second: AdminMessage = { ...message, id: 'm2', name: 'Hugo Lefèvre' };
    backend.expectOne(list(null)).flush({ member: [message, second], totalItems: 2 });
    await settle();
    root.querySelector<HTMLButtonElement>('#message-m1')?.focus();
    press('e', {}, document.activeElement ?? window);
    backend
      .expectOne('/api/contact/admin/messages/m1/archive')
      .flush({ ...message, status: 'archived', version: 2 });
    await settle();
    backend.expectOne(list(null)).flush({ member: [second], totalItems: 1 });
    await settle();
    expect(document.activeElement?.id).toBe('message-m2');
    expect(root.querySelector('article')?.getAttribute('aria-label')).toBe(
      'Message de Hugo Lefèvre',
    );

    // The button now acts on the next message, unseen: it does not keep the focus either.
    const archive: HTMLButtonElement | undefined = [
      ...root.querySelectorAll<HTMLButtonElement>('article button'),
    ].find((b) => b.textContent?.includes('Archiver'));
    const third: AdminMessage = { ...message, id: 'm3', name: 'Nora Petit' };
    archive?.focus();
    archive?.click();
    backend
      .expectOne('/api/contact/admin/messages/m2/archive')
      .flush({ ...second, status: 'archived', version: 2 });
    await settle();
    backend.expectOne(list(null)).flush({ member: [third], totalItems: 1 });
    await settle();
    expect(document.activeElement?.id).toBe('message-m3');

    const remove: HTMLButtonElement | undefined = [
      ...root.querySelectorAll<HTMLButtonElement>('article button'),
    ].find((b) => b.textContent?.includes('Supprimer'));
    remove?.focus();
    remove?.click();
    await settle();
    [...document.querySelectorAll<HTMLButtonElement>('[data-slot="alert-dialog-content"] button')]
      .find((b) => b.textContent?.trim() === 'Supprimer')
      ?.click();
    await settle();
    backend
      .expectOne('/api/contact/admin/messages/m3')
      .flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    backend.expectOne(list(null)).flush({ member: [], totalItems: 0 });
    await settle();
    expect(document.activeElement).toBe(root.querySelector('[role="tabpanel"]'));
  });

  it('moves along the filter tabs with the arrows and loads one only on Enter', async () => {
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    backend.expectOne(list(null)).flush({ member: [], totalItems: 0 });
    await settle();
    const tabs: HTMLButtonElement[] = [
      ...root.querySelectorAll<HTMLButtonElement>('ui-page-header [role="tab"]'),
    ];
    tabs[0]?.focus();
    tabs[0]?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', keyCode: 39, bubbles: true }),
    );
    await settle();
    expect(document.activeElement).toBe(tabs[1]);
    expect(tabs[1]?.getAttribute('aria-selected')).toBe('false');
    backend.expectNone((r) => !count(r));
    tabs[1]?.click();
    await settle();
    backend.expectOne(list('received')).flush({ member: [], totalItems: 0 });
    await settle();
    expect(tabs[1]?.getAttribute('aria-selected')).toBe('true');
  });

  it('shows a load failure as a danger alert with a retry and a write conflict as a warning toast', async () => {
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    const toasts: ToastSpies = spyToasts();
    backend.expectOne(list(null)).flush(null, { status: 500, statusText: 'Server Error' });
    await settle();
    const alert: () => Element | null = (): Element | null =>
      root.querySelector('[data-slot="alert"]');
    expect(alert()?.getAttribute('data-variant')).toBe('danger');
    expect(alert()?.getAttribute('role')).toBe('alert');
    // Its own frame only: no box around it.
    expect(root.querySelector('[data-slot="tile"]')).toBeNull();
    expect(alert()?.textContent).toContain('Le service ne répond pas.');
    [...(alert()?.querySelectorAll('button') ?? [])]
      .find((b) => b.textContent?.trim() === 'Réessayer')
      ?.click();
    await settle();
    backend.expectOne(list(null)).flush(null, { status: 500, statusText: 'Server Error' });
    await settle();
    expect(alert()?.getAttribute('data-variant')).toBe('danger');

    [...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Lus')?.click();
    await settle();
    backend.expectOne(list('read')).flush({ member: [message], totalItems: 1 });
    await settle();
    expect(alert()).toBeNull();
    expect(details()).toContain('Message non lu.');

    [...root.querySelectorAll('button')].find((b) => b.textContent?.includes('Archiver'))?.click();
    backend
      .expectOne('/api/contact/admin/messages/m1/archive')
      .flush(
        { code: 'contact.version-mismatch' },
        { status: 412, statusText: 'Precondition Failed' },
      );
    await settle();
    backend
      .expectOne(list('read'))
      .flush({ member: [{ ...message, status: 'read' }], totalItems: 1 });
    await settle();
    expect(toasts.warning).toHaveBeenCalledWith(
      'Ce message a changé entre-temps\u00a0; la liste a été rechargée.',
    );
    expect(toasts.success).not.toHaveBeenCalled();
    expect(alert()).toBeNull();
    expect(details()).toContain('Message lu.');
  });

  it('gives the focus to the new "Réessayer", then to the message on screen once the list is read', async () => {
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    document.body.append(root);
    const retry: () => HTMLButtonElement | null = (): HTMLButtonElement | null =>
      root.querySelector<HTMLButtonElement>('[data-slot="alert"] button');
    const fail: () => Promise<void> = async (): Promise<void> => {
      backend.expectOne(list(null)).flush(null, { status: 500, statusText: 'Server Error' });
      await settle();
    };
    await fail();
    retry()?.focus();
    retry()?.click();
    await settle();
    await fail();
    expect(document.activeElement).toBe(retry());
    retry()?.click();
    await settle();
    backend.expectOne(list(null)).flush({ member: [message], totalItems: 1 });
    await settle();
    expect(document.activeElement?.id).toBe('message-m1');
  });

  it('gives the focus to the message then shown when the one marked read had left the list', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { backend, root, settle }: Page = await setupAt('/?status=received');
    document.body.append(root);
    const second: AdminMessage = { ...message, id: 'm2', name: 'Hugo Lefèvre' };
    backend.expectOne(count).flush({ member: [message], totalItems: 2 });
    backend.expectOne(list('received')).flush({ member: [message, second], totalItems: 2 });
    await settle();
    root.querySelector<HTMLButtonElement>('#message-m1')?.focus();
    await vi.advanceTimersByTimeAsync(1000);
    // Read in another tab meanwhile.
    backend
      .expectOne('/api/contact/admin/messages/m1/read')
      .flush(
        { code: 'contact.version-mismatch' },
        { status: 412, statusText: 'Precondition Failed' },
      );
    await settle();
    backend.expectOne(list('received')).flush({ member: [second], totalItems: 1 });
    await settle();
    expect(document.activeElement?.id).toBe('message-m2');
  });

  it('says that a message deleted elsewhere no longer exists, and takes it off the list', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    document.body.append(root);
    const toasts: ToastSpies = spyToasts();
    const second: AdminMessage = { ...message, id: 'm2', name: 'Hugo Lefèvre', status: 'read' };
    const gone: (url: string, left: readonly AdminMessage[]) => Promise<void> = async (
      url: string,
      left: readonly AdminMessage[],
    ): Promise<void> => {
      backend
        .expectOne(url)
        .flush({ code: 'contact.not-found' }, { status: 404, statusText: 'Not Found' });
      await settle();
      backend.expectOne(list(null)).flush({ member: left, totalItems: left.length });
      await settle();
    };
    backend.expectOne(list(null)).flush({ member: [message, second], totalItems: 2 });
    await settle();
    root.querySelector<HTMLButtonElement>('#message-m1')?.focus();
    // Read by being shown.
    await vi.advanceTimersByTimeAsync(1000);
    await gone('/api/contact/admin/messages/m1/read', [second]);
    expect(document.activeElement?.id).toBe('message-m2');

    [...root.querySelectorAll('button')].find((b) => b.textContent?.includes('Archiver'))?.click();
    await gone('/api/contact/admin/messages/m2/archive', []);
    expect(root.querySelector('[data-slot="empty"]')).not.toBeNull();
    expect(toasts.warning.mock.calls).toEqual([
      ['Ce message n’existe plus\u00a0: la liste a été rechargée.'],
      ['Ce message n’existe plus\u00a0: la liste a été rechargée.'],
    ]);
    expect(toasts.error).not.toHaveBeenCalled();
  });

  it('reports a failed automatic read in an error toast with its cause, without retrying it', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    const toasts: ToastSpies = spyToasts();
    backend.expectOne(list(null)).flush({ member: [message], totalItems: 1 });
    await settle();
    await vi.advanceTimersByTimeAsync(1000);
    backend
      .expectOne('/api/contact/admin/messages/m1/read')
      .flush(null, { status: 503, statusText: 'Unavailable' });
    await settle();
    expect(toasts.error).toHaveBeenCalledWith('Le message n’a pas été marqué comme lu.', {
      description: 'Le service ne répond pas. Réessayez dans un moment.',
    });
    expect(toasts.success).not.toHaveBeenCalled();
    expect(root.querySelector('[data-slot="alert"]')).toBeNull();
    expect(root.querySelector('li')?.textContent).toContain('Non lu');
    backend.expectNone(list(null));
    await vi.advanceTimersByTimeAsync(2000);
    backend.expectNone('/api/contact/admin/messages/m1/read');
  });

  it('describes the keyboard actions in tooltips', async () => {
    const { backend, fixture, root, settle }: ReturnType<typeof setup> = setup();
    backend.expectOne(list(null)).flush({ member: [message], totalItems: 1 });
    await settle();
    const tip: (
      label: string,
    ) => Promise<{ keys: string[]; shortcut: string | null; text: string }> = async (
      label: string,
    ): Promise<{ keys: string[]; shortcut: string | null; text: string }> => {
      const button: HTMLButtonElement | undefined = [
        ...root.querySelectorAll<HTMLButtonElement>('article button'),
      ].find((b) => b.textContent?.includes(label));
      button?.dispatchEvent(new FocusEvent('focusin'));
      await fixture.whenStable();
      const tooltip: Element | null = document.querySelector('[role="tooltip"]');
      const result: { keys: string[]; shortcut: string | null; text: string } = {
        text: tooltip?.querySelector('span')?.textContent?.trim() ?? '',
        // Single letters: one cap, no platform modifier.
        keys: [...(tooltip?.querySelectorAll('kbd') ?? [])].map((k) => k.textContent ?? ''),
        shortcut: button?.getAttribute('aria-keyshortcuts') ?? null,
      };
      button?.dispatchEvent(new FocusEvent('focusout'));
      await fixture.whenStable();
      return result;
    };
    expect(await tip('Archiver')).toEqual({ text: 'Raccourci', keys: ['E'], shortcut: 'E' });
    // R stands on its button: a tooltip would open there each time the focus comes back from a reply.
    expect(await tip('Répondre')).toEqual({ text: '', keys: [], shortcut: 'R' });
    expect(root.querySelector('[data-slot="message-foot"] kbd')?.textContent).toBe('R');
    expect(root.querySelectorAll('article [aria-keyshortcuts]')).toHaveLength(2);
    // No bar of key hints under the list: the shortcuts dialog of the layout (?) names J and K.
    expect(root.querySelector('contact-message-list-dataview kbd')).toBeNull();
  });

  it('opens a message in a right sheet on narrow screens and acts on it there', async () => {
    const query: FakeMediaQuery = stubNarrow();
    const { backend, fixture, root, settle }: ReturnType<typeof setup> = setup();
    const toasts: ToastSpies = spyToasts();
    const second: AdminMessage = { ...message, id: 'm2', name: 'Hugo Lefèvre' };
    backend.expectOne(list(null)).flush({ member: [message, second], totalItems: 2 });
    await settle();
    const sheet: () => HTMLElement | null = (): HTMLElement | null =>
      document.querySelector<HTMLElement>('[data-slot="sheet-content"]');
    const current: () => (string | null)[] = (): (string | null)[] =>
      [...root.querySelectorAll<HTMLButtonElement>('li button')].map((b) =>
        b.getAttribute('aria-current'),
      );
    expect(root.querySelector('article')).toBeNull();
    expect(root.querySelector('ui-resizable-handle')).toBeNull();
    expect(sheet()).toBeNull();
    // No message shows while the sheet is closed, so no row is current.
    expect(current()).toEqual(['false', 'false']);

    root.querySelectorAll<HTMLButtonElement>('li button')[0]?.click();
    await settle();
    expect(current()).toEqual(['true', 'false']);
    // One ground, the raised surface of the sheet: neither a box in it nor a band behind the actions.
    expect(sheet()?.className).toContain('bg-surface-raised');
    expect(document.querySelector('[data-slot="tile"]')).toBeNull();
    expect(sheet()?.querySelector('[data-slot="message-actions"]')?.className).not.toMatch(
      /(^|\s)(border|bg-)/,
    );
    expect(sheet()?.getAttribute('role')).toBe('dialog');
    expect(sheet()?.getAttribute('aria-label')).toBe('Lecture du message');
    expect(sheet()?.className).toContain('border-l');
    expect(sheet()?.className).toContain('max-w-[640px]');
    const title: HTMLElement | null | undefined = sheet()?.querySelector(
      'h2[data-slot="sheet-title"]',
    );
    expect(title?.textContent?.trim()).toBe('Message de Camille Martin');
    expect(document.activeElement).toBe(title);
    expect(sheet()?.querySelector('article')?.getAttribute('aria-label')).toBe(
      'Message de Camille Martin',
    );

    // A second pick while it is open never stacks another sheet.
    root.querySelectorAll<HTMLButtonElement>('li button')[1]?.click();
    await settle();
    expect(document.querySelectorAll('[data-slot="sheet-content"]')).toHaveLength(1);
    expect(sheet()?.querySelector('article')?.getAttribute('aria-label')).toBe(
      'Message de Hugo Lefèvre',
    );

    // Keys typed in the sheet move through the list; the focus stays in the sheet.
    expect(press('k', {}, title ?? window).defaultPrevented).toBe(true);
    await settle();
    expect(sheet()?.querySelector('article')?.getAttribute('aria-label')).toBe(
      'Message de Camille Martin',
    );
    expect(document.activeElement?.id).not.toBe('message-m1');

    [...(sheet()?.querySelectorAll('button') ?? [])]
      .find((b) => b.textContent?.includes('Archiver'))
      ?.click();
    backend
      .expectOne('/api/contact/admin/messages/m1/archive')
      .flush({ ...message, status: 'archived', version: 2 });
    await settle();
    backend.expectOne(list(null)).flush({ member: [second], totalItems: 1 });
    await settle();
    expect(toasts.success).toHaveBeenCalledWith('Message archivé.');
    expect(sheet()).toBeNull();
    // The row that opened the sheet is gone: the one in its place takes the focus.
    expect(document.activeElement?.id).toBe('message-m2');

    root.querySelector<HTMLButtonElement>('li button')?.click();
    await settle();
    const close: HTMLButtonElement | null | undefined = sheet()?.querySelector<HTMLButtonElement>(
      'button[aria-label="Fermer"]',
    );
    expect(close).not.toBeNull();
    close?.click();
    await settle();
    expect(sheet()).toBeNull();
    expect(current()).toEqual(['false']);

    // Widening the window closes the sheet: the second pane shows the message.
    root.querySelector<HTMLButtonElement>('li button')?.click();
    await settle();
    expect(sheet()).not.toBeNull();
    query.listener?.({ matches: false });
    await settle();
    expect(sheet()).toBeNull();
    expect(root.querySelector('article')?.getAttribute('aria-label')).toBe(
      'Message de Hugo Lefèvre',
    );
    expect(current()).toEqual(['true']);

    query.listener?.({ matches: true });
    await settle();
    root.querySelector<HTMLButtonElement>('li button')?.click();
    await settle();
    fixture.destroy();
    expect(query.listener).toBeNull();
    expect(sheet()).toBeNull();
  });

  it('marks read only once the sheet shows the message, and reloads silently on a conflict', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    stubNarrow();
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    const toasts: ToastSpies = spyToasts();
    backend.expectOne(list(null)).flush({ member: [message], totalItems: 1 });
    await settle();
    // The list alone shows no message.
    await vi.advanceTimersByTimeAsync(2000);
    backend.expectNone('/api/contact/admin/messages/m1/read');
    root.querySelector<HTMLButtonElement>('li button')?.click();
    await settle();
    await vi.advanceTimersByTimeAsync(1000);
    backend
      .expectOne('/api/contact/admin/messages/m1/read')
      .flush(
        { code: 'contact.version-mismatch' },
        { status: 412, statusText: 'Precondition Failed' },
      );
    await settle();
    backend
      .expectOne(list(null))
      .flush({ member: [{ ...message, status: 'read', version: 2 }], totalItems: 1 });
    await settle();
    expect(toasts.warning).not.toHaveBeenCalled();
    expect(toasts.error).not.toHaveBeenCalled();
    expect(document.querySelector('[data-slot="sheet-content"] article')).not.toBeNull();
    expect(details()).toContain('Message lu.');
  });

  it('closes the reading sheet when a conflicting read reloads the list without its message', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    stubNarrow();
    const { backend, root, settle }: Page = await setupAt('/?status=received');
    backend.expectOne(list('received')).flush({ member: [message], totalItems: 1 });
    await settle();
    root.querySelector<HTMLButtonElement>('li button')?.click();
    await settle();
    await vi.advanceTimersByTimeAsync(1000);
    backend
      .expectOne('/api/contact/admin/messages/m1/read')
      .flush(
        { code: 'contact.version-mismatch' },
        { status: 412, statusText: 'Precondition Failed' },
      );
    await settle();
    backend.expectOne(list('received')).flush({ member: [], totalItems: 0 });
    await settle();
    expect(document.querySelector('[data-slot="sheet-content"]')).toBeNull();
  });

  it('names the empty state after the selected tab and offers the way back to every message', async () => {
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    document.body.append(root);
    backend.expectOne(list(null)).flush({ member: [], totalItems: 0 });
    await settle();
    const state = (): HTMLElement | null => root.querySelector<HTMLElement>('[data-slot="empty"]');
    const empty: () => string[] = (): string[] =>
      [...root.querySelectorAll('[data-slot="empty"] p')].map((p) => p.textContent?.trim() ?? '');
    const action = (): HTMLButtonElement | null =>
      root.querySelector<HTMLButtonElement>('[data-slot="empty-content"] button');
    const all: string =
      'Les messages envoyés depuis le formulaire de contact du site arrivent ici. Ils sont supprimés automatiquement trois ans après leur réception.';
    // Nothing follows the list in its panel: the empty state fills it.
    expect(state()?.dataset['layout']).toBe('fill');
    expect(empty()).toEqual(['Aucun message', all]);
    expect(action()).toBeNull();
    const tabs: HTMLButtonElement[] = [
      ...root.querySelectorAll<HTMLButtonElement>('ui-page-header [role="tab"]'),
    ];
    for (const [index, status, texts] of [
      [
        1,
        'received',
        [
          'Aucun message non lu',
          'Les nouveaux messages restent dans cet onglet jusqu’à leur lecture.',
        ],
      ],
      [
        2,
        'read',
        ['Aucun message lu', 'Un message affiché pendant une seconde passe dans cet onglet.'],
      ],
      [
        3,
        'archived',
        [
          'Aucun message archivé',
          'Archivez un message avec E ou son bouton « Archiver » pour le ranger ici.',
        ],
      ],
    ] as const) {
      tabs[index]?.click();
      await settle();
      backend.expectOne(list(status)).flush({ member: [], totalItems: 0 });
      await settle();
      expect(empty()).toEqual(texts);
      expect(action()?.textContent?.trim()).toBe('Voir tous les messages');
    }
    action()?.focus();
    action()?.click();
    await settle();
    backend.expectOne(list(null)).flush({ member: [], totalItems: 0 });
    await settle();
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true');
    expect(empty()).toEqual(['Aucun message', all]);
    // The button left with the empty state of the filter.
    expect(document.activeElement).toBe(tabs[0]);
  });

  it('shows the load failure without an empty state', async () => {
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    backend
      .expectOne(list(null))
      .flush({ title: 'Indisponible' }, { status: 503, statusText: 'Service Unavailable' });
    await settle();
    expect(root.querySelector('[uiAlert]')).not.toBeNull();
    expect(root.querySelector('[data-slot="empty"]')).toBeNull();
  });

  it('counts every message beside the heading whatever the tab, and the unread ones on "Non lus"', async () => {
    const { backend, fixture, root, settle }: ReturnType<typeof setup> = setup();
    const heading: () => string | undefined = (): string | undefined =>
      root.querySelector('ui-page-header h1')?.textContent?.replace(/\s+/g, ' ').trim();
    const unread: () => Element | null = (): Element | null =>
      root.querySelector('ui-page-header [role="tab"] [data-slot="count-badge"]');
    fixture.detectChanges();
    // No false zero before the first answer.
    expect(heading()).toBe('Messages');
    expect(unread()).toBeNull();
    backend.expectOne(list(null)).flush({
      member: [message, { ...message, id: 'm2', status: 'read' }],
      totalItems: 8,
    });
    await settle();
    // The unfiltered list gives the heading figure by itself.
    backend.expectNone(count);
    expect(heading()).toBe('Messages 8 messages');
    expect(root.querySelector('ui-page-header h1 .sr-only')?.textContent).toBe(' messages');
    // Elsewhere than "Non lus" the tab shows the owner summary, unknown here since no layout
    // refreshed it.
    expect(unread()).toBeNull();

    const tabs: () => HTMLButtonElement[] = (): HTMLButtonElement[] => [
      ...root.querySelectorAll<HTMLButtonElement>('ui-page-header [role="tab"]'),
    ];
    tabs()[1]?.click();
    await settle();
    backend.expectOne(list('received')).flush({
      member: [message, { ...message, id: 'm3' }],
      totalItems: 120,
    });
    await settle();
    // The loaded unread list gives the count of its tab: a plain figure capped at 99+, then the
    // spoken words.
    expect(unread()?.textContent?.trim()).toBe('99+ non lus');
    expect(unread()?.querySelector('.sr-only')?.textContent).toBe(' non lus');
    expect(unread()?.className).toContain('bg-transparent');
    expect(unread()?.className).not.toContain('bg-surface-selected');
    expect(unread()?.getAttribute('data-variant')).toBeNull();
    expect(unread()?.closest('[role="tab"]')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Non lus 99+ non lus',
    );
    expect(heading()).toBe('Messages 8 messages');

    tabs()[3]?.click();
    await settle();
    backend
      .expectOne(list('archived'))
      .flush({ member: [{ ...message, status: 'archived' }], totalItems: 1 });
    await settle();
    // Another tab keeps the overall count: the heading means one thing on every tab.
    expect(heading()).toBe('Messages 8 messages');
    backend.expectNone(count);
    expect(root.querySelector('ul')?.getAttribute('aria-label')).toBe('Messages archivés');
    expect(unread()).toBeNull();
  });

  it('restores the filter tab from the URL and follows it on Back and on the sidebar link', async () => {
    const { backend, root, settle }: Page = await setupAt('/?status=archived');
    const selected: () => string | undefined = (): string | undefined =>
      [...root.querySelectorAll<HTMLButtonElement>('ui-page-header [role="tab"]')]
        .find((b) => b.getAttribute('aria-selected') === 'true')
        ?.textContent?.trim();
    backend.expectNone(list(null));
    backend
      .expectOne(list('archived'))
      .flush({ member: [{ ...message, status: 'archived' }], totalItems: 1 });
    await settle();
    expect(selected()).toBe('Archivés');
    expect(root.querySelector('ul')?.getAttribute('aria-label')).toBe('Messages archivés');

    const router: Router = TestBed.inject<Router>(Router);
    await router.navigateByUrl('/?status=read');
    await settle();
    backend.expectOne(list('read')).flush({ member: [], totalItems: 0 });
    await settle();
    expect(selected()).toBe('Lus');

    await router.navigateByUrl('/?status=received');
    await settle();
    backend.expectOne(list('received')).flush({ member: [], totalItems: 0 });
    await settle();
    expect(selected()).toBe('Non lus');

    // The bare URL (the sidebar entry) is the "Tous" tab; an unknown value falls back to it too.
    await router.navigateByUrl('/');
    await settle();
    backend.expectOne(list(null)).flush({ member: [], totalItems: 0 });
    await settle();
    expect(selected()).toBe('Tous');
    await router.navigateByUrl('/?status=spam');
    await settle();
    backend.expectNone((r) => !count(r));
    expect(selected()).toBe('Tous');
  });

  it('lays out each row on a fixed grid with the time beside the sender', async () => {
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    backend.expectOne(list(null)).flush({
      member: [message, { ...message, id: 'm2', status: 'read' }, { ...message, id: 'm3' }],
      totalItems: 3,
    });
    await settle();
    const [current, read, unread] = [...root.querySelectorAll<HTMLButtonElement>('li > button')];
    const part: (row: Element | undefined, name: string) => Element | null | undefined = (
      row: Element | undefined,
      name: string,
    ): Element | null | undefined => row?.querySelector(`[data-slot="${name}"]`);
    for (const row of [current, read, unread]) {
      expect(row?.className).toContain('grid-cols-[minmax(0,1fr)_auto]');
      expect(row?.querySelector('time')?.className).toContain('col-start-2 row-start-1');
      expect(row?.querySelector('time')?.getAttribute('datetime')).toBe(message.receivedAt);
      expect(part(row, 'message-sender')?.textContent?.trim()).toBe('Camille Martin');
      expect(part(row, 'message-subject')?.textContent?.trim()).toBe('Une offre de poste');
      // One line of the message, cut by the pane.
      expect(part(row, 'message-excerpt')?.textContent).toContain('nous recrutons.');
      expect(part(row, 'message-excerpt')?.classList).toContain('line-clamp-1');
      expect(row?.getAttribute('data-slot')).toBe('item');
      expect(row?.querySelector('[data-slot="avatar"]')).toBeNull();
    }
    // Unread: a dot in the colour of the site beside the sender in semibold, and the state in words, read first.
    for (const row of [current, unread]) {
      expect(part(row, 'unread-dot')?.getAttribute('aria-hidden')).toBe('true');
      expect(part(row, 'unread-dot')?.classList).toContain('bg-brand');
      expect(part(row, 'unread-dot')?.previousElementSibling).toBe(part(row, 'message-sender'));
      expect(part(row, 'message-sender')?.classList).toContain('font-semibold');
      expect(row?.querySelector('.sr-only')?.textContent).toBe('Non lu');
    }
    expect(part(read, 'unread-dot')).toBeNull();
    expect(part(read, 'message-sender')?.classList).not.toContain('font-semibold');
    expect(read?.querySelector('.sr-only')).toBeNull();
    expect(current?.getAttribute('aria-current')).toBe('true');
    // The panes let their content shrink instead of overflowing.
    const pane: HTMLElement | null = root.querySelector('[uiResizablePanel]');
    expect(pane?.className).toContain('grid-cols-[minmax(0,1fr)]');
    expect(root.querySelector('contact-message-list-dataview')?.className).toContain('min-w-0');
  });

  it('slides one selected surface to the open row', async () => {
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    backend.expectOne(list(null)).flush({
      member: [message, { ...message, id: 'm2' }, { ...message, id: 'm3' }],
      totalItems: 3,
    });
    await settle();
    const surface: () => HTMLElement | null = (): HTMLElement | null =>
      root.querySelector<HTMLElement>('[data-slot="current-row"]');
    const first: HTMLElement | null = surface();
    expect(first?.classList).toContain('bg-surface-selected');
    expect(first?.getAttribute('aria-hidden')).toBe('true');
    expect(first?.style.getPropertyValue('translate')).toContain('calc(0 *');
    // It has the height of a row, which its distance is counted in.
    const height: string | undefined = [...(first?.classList ?? [])].find((c) => /^h-/.test(c));
    expect(height).toBeDefined();
    for (const row of root.querySelectorAll('li > button')) expect(row.classList).toContain(height);

    press('j');
    press('j');
    await settle();
    // The same element, moved: a new one could not slide.
    expect(surface()).toBe(first);
    expect(first?.style.getPropertyValue('translate')).toContain('calc(2 *');
  });

  it('separates the two panes by the handle alone, without a frame around them', async () => {
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    backend.expectOne(list(null)).flush({ member: [message], totalItems: 1 });
    await settle();
    const group: HTMLElement | null = root.querySelector('[uiResizablePanelGroup]');
    expect(group).not.toBeNull();
    for (const element of [group, group?.parentElement]) {
      expect(element?.className).not.toMatch(/(^|\s)(border|bg-surface-raised|rounded-(lg|xl))/);
    }
    expect(root.querySelectorAll('ui-resizable-handle')).toHaveLength(1);
  });

  it('heads the reading pane with the subject and the sender, then the text and its details', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-20T12:00:00.000Z') });
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    backend.expectOne(list(null)).flush({ member: [message], totalItems: 1 });
    await settle();
    const article: HTMLElement | null = root.querySelector('article');
    const actions: string[] = [
      ...(article?.querySelectorAll('[data-slot="message-actions"] > :is(a, button)') ?? []),
    ].map((action) => action.getAttribute('aria-label') ?? action.textContent?.trim() ?? '');
    expect(actions).toEqual(['Archiver', 'Supprimer', 'Autres actions']);
    const header: HTMLElement | null | undefined = article?.querySelector('header');
    expect(header?.querySelector('h2')?.textContent?.trim()).toBe('Une offre de poste');
    expect(header?.querySelector('p')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Camille Martin · Atelier Nord',
    );
    expect(header?.querySelector('a')?.textContent).toBe('camille@exemple.fr');
    expect(header?.querySelector('a')?.getAttribute('href')).toBe('mailto:camille@exemple.fr');
    // The date is beside the sender, as the list writes it, its meaning spoken.
    const received: HTMLTimeElement | null | undefined = header?.querySelector('time');
    expect(received?.getAttribute('datetime')).toBe(message.receivedAt);
    expect(received?.textContent).toMatch(/^2 nov\. à \d{2}:\d{2}$/);
    expect(received?.textContent).toBe(root.querySelector('li time')?.textContent);
    expect(received?.previousElementSibling?.textContent).toBe('Reçu');

    // The text comes right after the header, the details after it, in one line without a list.
    const body: HTMLElement | null | undefined = article?.querySelector(
      'header + div > [data-slot="message-text"]',
    );
    expect(body?.textContent).toBe('Bonjour,\nnous recrutons.');
    expect(body?.className).toContain('whitespace-pre-line');
    expect(body?.nextElementSibling?.getAttribute('data-slot')).toBe('message-details');
    expect(details()).toBe(
      'Message non lu. Écrit en français. Suppression automatique le 2 nov. 2029.',
    );
    expect(article?.querySelector('dl')).toBeNull();
    // The text keeps lines of about 68 characters at 16 px, and scrolls without the actions nor the answer.
    expect(body?.className).toContain('max-w-[54ch]');
    expect(body?.className).toContain('text-base/7');
    const scroller: Element | null | undefined = body?.closest('[data-slot="message-scroll"]');
    expect(scroller?.className).toContain('overflow-y-auto');
    expect(scroller?.querySelector('[data-slot="message-actions"]')).toBeNull();
    const foot: HTMLElement | null | undefined = article?.querySelector(
      '[data-slot="message-foot"]',
    );
    expect(foot?.closest('[data-slot="message-scroll"]')).toBeNull();
    expect(foot?.textContent).toContain('Répondre');
  });

  it('takes the singular for zero messages in French', async () => {
    const { backend, root, settle }: Page = setup();
    backend.expectOne(list(null)).flush({ member: [], totalItems: 0 });
    await settle();
    expect(root.querySelector('ui-page-header h1')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Messages 0 message',
    );
  });

  it('follows the plural rules and the date formats of another build locale', async () => {
    TestBed.configureTestingModule({
      providers: [...PROVIDERS, { provide: LOCALE_ID, useValue: 'en-US' }],
    });
    const { backend, root, settle }: Page = render();
    backend.expectOne(list(null)).flush({ member: [], totalItems: 0 });
    await settle();
    // English takes the plural for zero; the words stay the untranslated French source here.
    expect(root.querySelector('ui-page-header h1')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Messages 0 messages',
    );
    root.querySelectorAll<HTMLButtonElement>('ui-page-header [role="tab"]')[3]?.click();
    await settle();
    backend
      .expectOne(list('archived'))
      .flush({ member: [{ ...message, status: 'archived' }], totalItems: 1 });
    await settle();
    expect(details()).toContain('Nov 2, 2029');
  });

  it('pages through the messages', async () => {
    const { backend, root, settle }: ReturnType<typeof setup> = setup();
    const full: {
      id: string;
      name: string;
      company: string | null;
      email: string;
      subject: 'project' | 'job' | 'other';
      message: string;
      locale: 'fr' | 'en';
      status: AdminMessageStatus;
      receivedAt: string;
      purgeAt: string;
      version: number;
    }[] = Array.from({ length: 20 }, (_, i) => ({ ...message, id: `m${i}` }));
    backend.expectOne(list(null)).flush({ member: full, totalItems: 21 });
    await settle();
    const button: (label: string) => HTMLButtonElement | undefined = (
      label: string,
    ): HTMLButtonElement | undefined =>
      [...root.querySelectorAll<HTMLButtonElement>('nav button')].find((b) =>
        b.textContent?.includes(label),
      );
    expect(root.querySelector('nav')?.textContent).toContain('1 / 2');
    expect(button('Précédents')?.getAttribute('aria-disabled')).toBe('true');

    button('Suivants')?.click();
    await settle();
    backend
      .expectOne(list(null, 2))
      .flush({ member: [{ ...message, id: 'last' }], totalItems: 21 });
    await settle();
    expect(root.querySelector('nav')?.textContent).toContain('2 / 2');
    expect(button('Suivants')?.getAttribute('aria-disabled')).toBe('true');

    button('Précédents')?.click();
    await settle();
    backend.expectOne(list(null, 1)).flush({ member: full, totalItems: 21 });
    await settle();
    expect(root.querySelector('nav')?.textContent).toContain('1 / 2');
  });
});

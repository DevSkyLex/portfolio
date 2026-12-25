import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import {
  ChangeDetectionStrategy,
  Component,
  LOCALE_ID,
  type Provider,
  signal,
} from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { type Routes, Router, provideRouter } from '@angular/router';
import { provideAdminInboxSummary } from '@vfortin/contact-web-data-access/summary';
import {
  AdminProjectNavigationPort,
  provideAdminProjectNavigation,
} from '@vfortin/content-web-data-access/navigation';
import { provideAdminSession } from '@vfortin/identity-web-data-access/session';
import { SidebarTriggerComponent } from '@vfortin/ui';
import { type CallState, successCallState } from '@vfortin/web-http';
import { AdminLayoutComponent } from '@internal/web-shell/lib/admin/layouts/admin-layout/admin-layout.component';

/**
 * Interface FakeMediaQuery
 * @interface FakeMediaQuery
 *
 * @description
 * Narrow layout query answered by the stubbed `matchMedia`, with the listener the layout registered.
 */
interface FakeMediaQuery {
  // #region Properties
  /**
   * Property matches
   *
   * @description
   * Whether the window is narrow.
   *
   * @type {boolean}
   */
  matches: boolean;

  /**
   * Property listener
   *
   * @description
   * Change listener registered by the layout, `null` once removed.
   *
   * @type {((event: { matches: boolean }) => void) | null}
   */
  listener: ((event: { matches: boolean }) => void) | null;
  // #endregion
}

/**
 * Function flush
 *
 * @description
 * Advances one timer turn so promise continuations and overlays settle.
 *
 * @returns {Promise<unknown>} Resolves on the next timer turn.
 */
const flush: () => Promise<unknown> = (): Promise<unknown> =>
  new Promise((resolve) => setTimeout(resolve));

/**
 * Function stubWidth
 *
 * @description
 * Replaces `matchMedia` with a query of the given width class whose change listener can be fired;
 * the listeners of other queries, such as the colour scheme's, are dropped.
 *
 * @param {boolean} matches - Whether the window starts narrow.
 *
 * @returns {FakeMediaQuery} Query state shared with the stub.
 */
function stubWidth(matches: boolean): FakeMediaQuery {
  const query: FakeMediaQuery = { matches, listener: null };
  vi.stubGlobal('matchMedia', (media: string) => ({
    media,
    get matches(): boolean {
      return query.matches;
    },
    addEventListener: (_: string, callback: (event: { matches: boolean }) => void): void => {
      if (media === '(max-width: 1023.98px)') query.listener = callback;
    },
    removeEventListener: (): void => {
      if (media === '(max-width: 1023.98px)') query.listener = null;
    },
  }));
  return query;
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
 * Component PageComponent
 * @class PageComponent
 *
 * @description
 * Routed page whose bar places the sidebar trigger, as the page header of the feature pages does.
 */
@Component({
  imports: [SidebarTriggerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<header><ui-sidebar-trigger class="-ml-2" /><span>Articles</span></header>`,
})
class PageComponent {}

/**
 * Function setup
 *
 * @description
 * Renders the admin layout with its owner ports over a test HTTP backend and answers the first
 * unread count.
 *
 * @param {Routes} routes - Routes added to the login one.
 * @param {Provider[]} providers - Extra providers, such as the build's `LOCALE_ID`.
 * @returns Fixture, root element and HTTP backend.
 */
async function setup(
  routes: Routes = [],
  providers: Provider[] = [],
): Promise<{
  backend: HttpTestingController;
  fixture: ComponentFixture<AdminLayoutComponent>;
  root: HTMLElement;
}> {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: 'admin/login', children: [] }, ...routes]),
      provideHttpClient(),
      provideHttpClientTesting(),
      provideAdminInboxSummary(),
      provideAdminProjectNavigation(),
      provideAdminSession(),
      ...providers,
    ],
  });
  const backend: HttpTestingController =
    TestBed.inject<HttpTestingController>(HttpTestingController);
  const fixture: ComponentFixture<AdminLayoutComponent> =
    TestBed.createComponent(AdminLayoutComponent);
  backend
    .expectOne((r) => r.url === '/api/contact/admin/messages')
    .flush({ member: [], totalItems: 0 });
  await fixture.whenStable();
  return { backend, fixture, root: fixture.nativeElement as HTMLElement };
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
 * Function transitionEnd
 *
 * @description
 * Dispatches the end of a transition on an element (jsdom has no `TransitionEvent`).
 *
 * @param {Element} target - Element whose transition ended.
 * @param {string} propertyName - Longhand property that finished.
 */
function transitionEnd(target: Element, propertyName: string): void {
  const event: Event = new Event('transitionend', { bubbles: true });
  Object.defineProperty(event, 'propertyName', { value: propertyName });
  target.dispatchEvent(event);
}

/**
 * Function openPage
 *
 * @description
 * Renders the layout with a routed page holding a sidebar trigger and returns its button.
 *
 * @returns Fixture, root element and the page's trigger button, absent when unavailable.
 */
async function openPage(): Promise<{
  fixture: ComponentFixture<AdminLayoutComponent>;
  root: HTMLElement;
  trigger: () => HTMLButtonElement | null;
}> {
  const { fixture, root } = await setup([
    { path: 'admin/articles', component: PageComponent },
    { path: 'admin/messages', component: PageComponent },
  ]);
  await TestBed.inject(Router).navigateByUrl('/admin/articles');
  await fixture.whenStable();
  return {
    fixture,
    root,
    trigger: (): HTMLButtonElement | null =>
      root.querySelector<HTMLButtonElement>('main ui-sidebar-trigger button'),
  };
}

/**
 * Function help
 *
 * @description
 * Finds the open keyboard shortcuts dialog.
 *
 * @returns {HTMLElement | undefined} The dialog panel, if open.
 */
function help(): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]')].find((panel) =>
    panel.textContent?.includes('Raccourcis clavier'),
  );
}

/**
 * Function sheet
 *
 * @description
 * Finds the side sheet of the narrow window.
 *
 * @returns {HTMLElement | null} The sheet panel, if open.
 */
function sheet(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-slot="sheet-content"]');
}

/**
 * Function chooseInWorkspaceMenu
 *
 * @description
 * Opens the menu at the head of the sidebar and activates one of its actions.
 *
 * @param {ComponentFixture<AdminLayoutComponent>} fixture - Rendered layout.
 * @param {ParentNode} sidebar - The `aside`, or the side sheet.
 * @param {string} label - Text of the action.
 */
async function chooseInWorkspaceMenu(
  fixture: ComponentFixture<AdminLayoutComponent>,
  sidebar: ParentNode,
  label: string,
): Promise<void> {
  sidebar.querySelector<HTMLButtonElement>('[data-slot="sidebar-header"] button')?.click();
  await fixture.whenStable();
  [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    .find((item) => item.textContent?.includes(label))
    ?.click();
  await fixture.whenStable();
}

/**
 * Function openSheet
 *
 * @description
 * Renders the layout of a narrow window on a routed page and opens the sidebar from the page trigger,
 * focused as under a keyboard.
 *
 * @returns Fixture, root element and trigger of {@link openPage}.
 */
async function openSheet(): ReturnType<typeof openPage> {
  const page: Awaited<ReturnType<typeof openPage>> = await openPage();
  page.trigger()?.focus();
  page.trigger()?.click();
  await page.fixture.whenStable();
  await flush();
  return page;
}

describe('AdminLayoutComponent', () => {
  afterEach(() => {
    // Overlays outlive a failed test: the sheet and the dialogs are attached to the document.
    TestBed.resetTestingModule();
    document.querySelector('.cdk-overlay-container')?.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('starts the sidebar at its stored width in pixels behind a separator inside it', async () => {
    localStorage.setItem('portfolio.admin.layout.sidebar', '264');
    measureGroup(1440);
    const { root } = await setup();
    const aside: HTMLElement | null = root.querySelector('aside');
    const main: HTMLElement | null = root.querySelector('main');
    const handle: HTMLElement | null = root.querySelector('ui-resizable-handle');
    expect(Number.parseFloat(aside?.style.flex ?? '')).toBeCloseTo((264 / 1440) * 100, 5);
    expect(Number.parseFloat(main?.style.flex ?? '')).toBeCloseTo((1176 / 1440) * 100, 5);
    expect(handle?.getAttribute('role')).toBe('separator');
    expect(handle?.getAttribute('aria-label')).toBe('Redimensionner la barre latérale');
    expect(handle?.getAttribute('aria-controls')).toBe(aside?.id);
    // Inside the complementary landmark, along its end edge (axe region rule).
    expect(handle?.parentElement).toBe(aside);
    expect(handle?.classList).toContain('end-0');
    expect(handle?.getAttribute('aria-valuenow')).toBe('18');
    expect(handle?.getAttribute('aria-valuemin')).toBe('14');
    expect(handle?.getAttribute('aria-valuemax')).toBe('25');
    // The hairline between the sidebar and the page (D36).
    expect(handle?.classList).toContain('bg-border');
    expect(handle?.classList).toContain('hover:bg-border-hover');
    expect(handle?.classList).toContain('focus-visible:bg-fg');
    expect(handle?.className).toContain('focus-visible:outline-accent/55');
    expect(handle?.className).not.toContain('outline-fg');
    // The page keeps the document scroll, so its sticky title bars still stick.
    expect(main?.className).toContain('overflow-visible');
    expect(main?.className).not.toContain('overflow-hidden');
  });

  it('falls back to 232 px for a percentage layout stored before or an out-of-bounds width', async () => {
    localStorage.setItem('portfolio.admin.layout.sidebar', '[20,80]');
    const { root } = await setup();
    // Not measured (jsdom): the default lays out as a fixed basis.
    expect(root.querySelector<HTMLElement>('aside')?.style.flex).toBe('0 0 232px');
    TestBed.resetTestingModule();
    localStorage.setItem('portfolio.admin.layout.sidebar', '150');
    const again: Awaited<ReturnType<typeof setup>> = await setup();
    expect(again.root.querySelector<HTMLElement>('aside')?.style.flex).toBe('0 0 232px');
  });

  it('resizes the sidebar by 16 px steps within 200 to 360 px, remembers it and resets it', async () => {
    measureGroup(1440);
    const { fixture, root } = await setup();
    const handle: HTMLElement | null = root.querySelector('ui-resizable-handle');
    expect(press('ArrowRight', {}, handle ?? window).defaultPrevented).toBe(true);
    await fixture.whenStable();
    expect(localStorage.getItem('portfolio.admin.layout.sidebar')).toBe('248');

    press('End', {}, handle ?? window);
    await fixture.whenStable();
    expect(localStorage.getItem('portfolio.admin.layout.sidebar')).toBe('360');
    press('Home', {}, handle ?? window);
    await fixture.whenStable();
    expect(localStorage.getItem('portfolio.admin.layout.sidebar')).toBe('200');
    // The label and the plain keys fit together down to the smallest width.
    expect(root.querySelector('aside button kbd')?.textContent?.trim()).toBe('Ctrl K');

    handle?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await fixture.whenStable();
    expect(localStorage.getItem('portfolio.admin.layout.sidebar')).toBe('232');
    expect(root.querySelector('aside button kbd')?.textContent?.trim()).toBe('Ctrl K');
  });

  it('marks the document while mounted and spans the viewport, scrollbar given back as a margin', async () => {
    const html: HTMLElement = document.documentElement;
    // A window 10 px wider than the document: a 10 px classic scrollbar.
    vi.spyOn(html, 'clientWidth', 'get').mockReturnValue(window.innerWidth - 10);
    const { fixture, root } = await setup();
    expect(html.hasAttribute('data-admin')).toBe(true);
    expect(html.style.getPropertyValue('--admin-scrollbar')).toBe('10px');
    expect(fixture.nativeElement.className).toContain('w-screen');
    expect(root.querySelector('[data-slot="resizable-panel-group"]')?.className).toContain(
      'mr-(--admin-scrollbar)',
    );
    fixture.destroy();
    expect(html.hasAttribute('data-admin')).toBe(false);
    expect(html.style.getPropertyValue('--admin-scrollbar')).toBe('');
  });

  it('takes for no scrollbar what overflows the page of a phone', async () => {
    // A phone counts in its window the 54 px that a long word adds to the page.
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(
      window.innerWidth - 54,
    );
    await setup();
    expect(document.documentElement.style.getPropertyValue('--admin-scrollbar')).toBe('0px');
  });

  it('retries a failed unread count from its toast and restores the badge', async () => {
    const { backend, fixture, root } = await setup();
    const messages = (): HTMLAnchorElement | undefined =>
      [...root.querySelectorAll<HTMLAnchorElement>('nav a')].find((link) =>
        link.textContent?.includes('Messages'),
      );
    await TestBed.inject(Router).navigateByUrl('/admin/login');
    await fixture.whenStable();
    backend
      .expectOne((r) => r.url === '/api/contact/admin/messages')
      .flush({ member: [], totalItems: 1 });
    await flush();
    await fixture.whenStable();
    expect(messages()?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Messages 1 non lu');
    expect(
      messages()?.parentElement?.querySelector('[data-slot="sidebar-menu-badge"]')?.textContent,
    ).toBe('1');

    await TestBed.inject(Router).navigateByUrl('/admin/login?again');
    await fixture.whenStable();
    backend
      .expectOne((r) => r.url === '/api/contact/admin/messages')
      .flush(null, { status: 500, statusText: 'Server Error' });
    await flush();
    await fixture.whenStable();
    const toastSelector: string = 'ui-toaster [data-slot="toast"][role="alert"]';
    const toast: HTMLElement | null = root.querySelector(toastSelector);
    expect(toast?.textContent).toContain('Nombre de messages indisponible.');
    expect(root.querySelector('aside [role="alert"]')).toBeNull();
    expect(messages()?.textContent?.trim()).toBe('Messages');
    const retry: HTMLButtonElement | undefined = [
      ...(toast?.querySelectorAll<HTMLButtonElement>('button') ?? []),
    ].find((button) => button.textContent?.trim() === 'Réessayer');
    retry?.click();
    backend
      .expectOne((r) => r.url === '/api/contact/admin/messages')
      .flush({ member: [], totalItems: 2 });
    await flush();
    await fixture.whenStable();
    expect(root.querySelector(toastSelector)).toBeNull();
    expect(messages()?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Messages 2 non lus');
  });

  it('skips to the page without changing the address', async () => {
    const { root } = await setup();
    const skip: HTMLAnchorElement | null = root.querySelector('a[href^="#ui-resizable-panel-"]');
    expect(skip?.textContent?.trim()).toBe('Aller au contenu');
    // Fixed and moved off-screen rather than sr-only: focused, it shows without moving the page.
    expect(skip?.className).toContain('fixed');
    expect(skip?.className).toContain('focus:translate-y-0');
    expect(skip?.className).not.toContain('not-sr-only');
    expect(skip?.compareDocumentPosition(root.querySelector('aside') as Node)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    const event: MouseEvent = new MouseEvent('click', { bubbles: true, cancelable: true });
    skip?.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(root.querySelector('main'));
    expect(skip?.getAttribute('href')).toBe(`#${root.querySelector('main')?.id}`);
  });

  it('opens the sidebar in a named side sheet from the page trigger below 1024 px', async () => {
    localStorage.setItem('portfolio.admin.layout.sidebar-collapsed', 'true');
    stubWidth(true);
    const { fixture, root, trigger } = await openPage();
    const aside: HTMLElement = root.querySelector('aside') as HTMLElement;
    // Not rendered twice, and the stored rail waits for a wider window.
    expect(aside.childElementCount).toBe(0);
    expect(aside.hasAttribute('data-collapsible')).toBe(false);
    expect(aside.className).toContain('@max-[1024px]:hidden');
    expect(sheet()).toBeNull();
    expect(trigger()?.getAttribute('aria-label')).toBe('Déployer la barre latérale');
    expect(trigger()?.getAttribute('aria-expanded')).toBe('false');
    expect(trigger()?.hasAttribute('aria-controls')).toBe(false);

    trigger()?.click();
    await fixture.whenStable();
    expect(sheet()?.getAttribute('role')).toBe('dialog');
    expect(sheet()?.getAttribute('aria-label')).toBe('Menu');
    expect(sheet()?.querySelector('nav')?.getAttribute('aria-label')).toBe('Administration');
    expect(sheet()?.querySelector('a[aria-current="page"]')?.textContent?.trim()).toBe('Articles');
    expect(trigger()?.getAttribute('aria-expanded')).toBe('true');
    expect(localStorage.getItem('portfolio.admin.layout.sidebar-collapsed')).toBe('true');
  });

  it('closes the side sheet on Escape and gives the focus back to its trigger', async () => {
    stubWidth(true);
    const { fixture, trigger } = await openSheet();
    expect(sheet()?.contains(document.activeElement)).toBe(true);

    sheet()?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }),
    );
    await flush();
    await fixture.whenStable();
    expect(sheet()).toBeNull();
    expect(document.activeElement).toBe(trigger());
    expect(trigger()?.getAttribute('aria-expanded')).toBe('false');
  });

  it('closes the side sheet on a navigation from one of its entries', async () => {
    stubWidth(true);
    const { fixture } = await openSheet();
    [...(sheet()?.querySelectorAll<HTMLAnchorElement>('nav a') ?? [])]
      .find((link) => link.getAttribute('href') === '/admin/messages')
      ?.click();
    await flush();
    await fixture.whenStable();
    expect(sheet()).toBeNull();
  });

  it('closes the side sheet on the entry of the page already shown', async () => {
    stubWidth(true);
    const { fixture } = await openSheet();
    sheet()?.querySelector<HTMLAnchorElement>('a[aria-current="page"]')?.click();
    await flush();
    await fixture.whenStable();
    expect(sheet()).toBeNull();
  });

  it('closes the side sheet in a wider window, where the sidebar returns to the page', async () => {
    const query: FakeMediaQuery = stubWidth(true);
    const { fixture, root } = await openSheet();
    query.matches = false;
    query.listener?.({ matches: false });
    await flush();
    await fixture.whenStable();
    expect(sheet()).toBeNull();
    expect(root.querySelector('aside nav')).not.toBeNull();

    // Narrow again: the sheet does not reopen by itself.
    query.matches = true;
    query.listener?.({ matches: true });
    await fixture.whenStable();
    expect(sheet()).toBeNull();
  });

  it('closes the side sheet for the palette, which takes the focus', async () => {
    stubWidth(true);
    const { fixture } = await openSheet();
    [...(sheet()?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
      .find((button) => button.textContent?.includes('Rechercher'))
      ?.click();
    await flush();
    await fixture.whenStable();
    TestBed.inject<HttpTestingController>(HttpTestingController)
      .expectOne('/api/content/admin/articles')
      .flush({ member: [], totalItems: 0 });
    await flush();
    await fixture.whenStable();
    expect(sheet()).toBeNull();
    const palette: Element | null = document.querySelector('[aria-label="Palette de commandes"]');
    expect(palette?.contains(document.activeElement)).toBe(true);
  });

  it('gives the focus back to the page bar after a palette opened from the side sheet', async () => {
    stubWidth(true);
    const { fixture, trigger } = await openSheet();
    [...(sheet()?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
      .find((button) => button.textContent?.includes('Rechercher'))
      ?.click();
    await flush();
    await fixture.whenStable();
    TestBed.inject<HttpTestingController>(HttpTestingController)
      .expectOne('/api/content/admin/articles')
      .flush({ member: [], totalItems: 0 });
    await flush();
    await fixture.whenStable();
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }),
    );
    await flush();
    await fixture.whenStable();
    expect(document.querySelector('[aria-label="Palette de commandes"]')).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it('closes the side sheet from its own button, for a screen reader without Escape', async () => {
    stubWidth(true);
    const { fixture, trigger } = await openSheet();
    const close: HTMLButtonElement | null | undefined = sheet()?.querySelector<HTMLButtonElement>(
      '[data-slot="dialog-close"]',
    );
    expect(close?.getAttribute('aria-label')).toBe('Fermer');
    close?.click();
    await flush();
    await fixture.whenStable();
    expect(sheet()).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it('leaves no side sheet behind when it goes away, as after a logout', async () => {
    stubWidth(true);
    const { fixture } = await openSheet();
    fixture.destroy();
    await flush();
    expect(sheet()).toBeNull();
  });

  it('stops following the width once destroyed', async () => {
    const query: FakeMediaQuery = stubWidth(true);
    const { fixture } = await setup();
    expect(query.listener).not.toBeNull();
    fixture.destroy();
    expect(query.listener).toBeNull();
  });

  it('renders no separator below the narrow breakpoint', async () => {
    const query: FakeMediaQuery = stubWidth(true);
    const { fixture, root } = await setup();
    expect(root.querySelector('ui-resizable-handle')).toBeNull();
    expect(root.querySelector('[uiResizablePanelGroup]')?.className).toContain(
      '@max-[1024px]:flex-col',
    );

    query.matches = false;
    query.listener?.({ matches: false });
    await fixture.whenStable();
    expect(root.querySelector('ui-resizable-handle')).not.toBeNull();
  });

  it('mounts one toaster and reports an unconfirmed logout in an error toast', async () => {
    const { backend, fixture, root } = await setup();
    const toasters: NodeListOf<Element> = document.querySelectorAll('[data-slot="toaster"]');
    expect(toasters).toHaveLength(1);
    expect(toasters[0]?.getAttribute('aria-label')).toBe('Notifications');
    expect(toasters[0]?.className).toContain('right-4');
    expect(root.querySelector('p[role="alert"]')).toBeNull();

    await chooseInWorkspaceMenu(fixture, root.querySelector('aside') as HTMLElement, 'déconnecter');
    backend.expectOne('/api/auth/logout').flush(null, { status: 503, statusText: 'Unavailable' });
    await flush();
    await fixture.whenStable();
    const toast: Element | null = document.querySelector('[data-slot="toast"]');
    expect(toast?.getAttribute('data-type')).toBe('error');
    expect(toast?.getAttribute('role')).toBe('alert');
    expect(toast?.textContent).toContain('La déconnexion n’a pas été confirmée. Réessayez.');
    toast?.querySelector<HTMLButtonElement>('button[aria-label="Fermer la notification"]')?.click();
    await fixture.whenStable();
    expect(document.querySelector('[data-slot="toast"]')).toBeNull();
  });

  it('opens the keyboard shortcuts help on ? outside fields and dialogs, once', async () => {
    const { fixture } = await setup();
    const field: HTMLInputElement = document.body.appendChild(document.createElement('input'));
    expect(press('?', {}, field).defaultPrevented).toBe(false);
    field.remove();
    expect(press('?', { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(press('/').defaultPrevented).toBe(false);
    expect(help()).toBeUndefined();

    expect(press('?', { shiftKey: true }).defaultPrevented).toBe(true);
    await fixture.whenStable();
    const panel: HTMLElement | undefined = help();
    expect(panel?.getAttribute('role')).toBe('dialog');
    expect(panel?.querySelector('h2')?.textContent?.trim()).toBe('Raccourcis clavier');
    const rows: string[] = [...(panel?.querySelectorAll('dl > div') ?? [])].map(
      (row) => row.querySelector('dt')?.textContent?.trim() ?? '',
    );
    expect(rows).toEqual([
      'Ouvrir la palette de commandes',
      'Afficher cette aide',
      'Réduire ou déployer la barre latérale',
      'Enregistrer un article',
      'Paragraphe',
      'Titre 2',
      'Titre 3',
      'Gras',
      'Italique',
      'Code',
      'Liste à puces',
      'Liste numérotée',
      'Citation',
      'Bloc de code',
      'Annuler',
      'Rétablir',
      'Naviguer entre les messages',
      'Répondre',
      'Archiver',
    ]);
    // One tab per context, opening on the shell-wide keys; only the editor tab, with two groups,
    // names them.
    expect(
      [...(panel?.querySelectorAll('[role="tab"]') ?? [])].map((tab) => tab.textContent?.trim()),
    ).toEqual(['Général', 'Édition', 'Messages']);
    expect(panel?.querySelector('[role="tab"][aria-selected="true"]')?.textContent?.trim()).toBe(
      'Général',
    );
    expect([...(panel?.querySelectorAll('h3') ?? [])].map((h3) => h3.textContent)).toEqual([
      'Articles',
      'Article',
    ]);
    const caps = (index: number): (string | null)[] =>
      [...(panel?.querySelectorAll('dd')[index]?.querySelectorAll('kbd') ?? [])].map(
        (kbd) => kbd.textContent,
      );
    // Only the platform's modifier: Ctrl outside Apple platforms.
    expect(caps(0)).toEqual(['Ctrl', 'K']);
    expect(panel?.querySelectorAll('dd')[0]?.querySelector('.sr-only')?.textContent).toBe(
      'Contrôle K',
    );
    // The article editor's shortcuts, as its toolbar tooltips name them.
    expect(caps(10)).toEqual(['Ctrl', 'Maj', '8']);
    expect(panel?.querySelectorAll('dd')[10]?.querySelector('.sr-only')?.textContent).toBe(
      'Contrôle Majuscule 8',
    );
    expect(caps(2)).toEqual(['[']);
    expect(panel?.querySelectorAll('dd')[2]?.querySelector('.sr-only')?.textContent).toBe(
      'Crochet ouvrant',
    );
    const footer: Element | null | undefined = panel?.querySelector(
      ':scope > [data-slot="dialog-footer"]',
    );
    expect(footer?.getAttribute('data-variant')).toBe('bar');
    expect(
      [...(footer?.querySelectorAll('[data-slot="kbd-hint"] .sr-only') ?? [])].map(
        (hint) => hint.textContent,
      ),
    ).toEqual(['Échap\u00a0: Fermer']);
    expect(panel?.className).toContain('[--dialog-inset:--spacing(6)]');
    expect(panel?.className).toContain('max-w-lg');
    const header: Element | null | undefined = panel?.querySelector(
      ':scope > [data-slot="dialog-header"]',
    );
    expect(header?.getAttribute('data-variant')).toBe('bar');
    expect(header?.querySelector('h2')?.textContent?.trim()).toBe('Raccourcis clavier');

    // Neither a ? typed inside the open help nor one from the page stacks a second help.
    const close: HTMLButtonElement | null | undefined = panel?.querySelector<HTMLButtonElement>(
      'button[data-slot="dialog-close"]',
    );
    expect(press('?', {}, close ?? window).defaultPrevented).toBe(false);
    press('?');
    await fixture.whenStable();
    expect(document.querySelectorAll('[data-slot="dialog-content"]')).toHaveLength(1);
    expect(close?.getAttribute('aria-label')).toBe('Fermer');
    close?.click();
    await flush();
    await fixture.whenStable();
    expect(help()).toBeUndefined();
  });

  it('groups the sections in the sidebar and offers them in the same order in the palette', async () => {
    const { backend, fixture, root } = await setup();
    const entries: HTMLAnchorElement[] = [
      ...root.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Administration"] a'),
    ];
    expect(entries.map((entry) => entry.textContent?.trim())).toEqual([
      'Tableau de bord',
      'Messages',
      'Articles',
      'Ce que je fais',
      'Expériences',
      'Formations',
      'FAQ',
      'Site',
      'Informations',
      'Mails',
      'Légal',
      'Maintenance',
      'Sécurité',
    ]);
    expect(entries.map((entry) => entry.getAttribute('href'))).toEqual([
      '/admin/dashboard',
      '/admin/messages',
      '/admin/articles',
      '/admin/skills',
      '/admin/experiences',
      '/admin/education',
      '/admin/faq',
      '/admin/site',
      '/admin/information',
      '/admin/mails',
      '/admin/legal',
      '/admin/maintenance',
      '/admin/security',
    ]);
    expect(entries.every((entry) => entry.querySelector('ng-icon') !== null)).toBe(true);
    // The sidebar is inside the complementary landmark.
    expect(root.querySelector('aside nav[aria-label="Administration"]')).not.toBeNull();

    press('k', { ctrlKey: true });
    backend.expectOne('/api/content/admin/articles').flush({ member: [], totalItems: 0 });
    await flush();
    await fixture.whenStable();
    const options: HTMLElement[] = [
      ...document.querySelectorAll<HTMLElement>('ui-command-group:first-of-type [role="option"]'),
    ];
    expect(options.map((option) => option.textContent?.trim())).toEqual(
      entries.map((entry) => entry.textContent?.trim()),
    );
    expect(options.every((option) => option.querySelector('ng-icon') !== null)).toBe(true);
  });

  it('opens the public site in the language of the build', async () => {
    const { root } = await setup([], [{ provide: LOCALE_ID, useValue: 'fr' }]);
    expect(root.querySelector('aside a[target="_blank"]')?.getAttribute('href')).toBe('/fr/');
    TestBed.resetTestingModule();
    const english: Awaited<ReturnType<typeof setup>> = await setup(
      [],
      [{ provide: LOCALE_ID, useValue: 'en' }],
    );
    expect(english.root.querySelector('aside a[target="_blank"]')?.getAttribute('href')).toBe(
      '/en/',
    );
  });

  it('tells a draft from a published article by its icon and in words in the palette', async () => {
    const navigation: AdminProjectNavigationPort = {
      items: signal([
        {
          id: 'a',
          label: 'Cadenway',
          keywords: [],
          path: '/admin/articles/a',
          status: 'published' as const,
        },
        {
          id: 'b',
          label: 'Movah',
          keywords: [],
          path: '/admin/articles/b',
          status: 'draft' as const,
        },
      ]),
      callState: signal<CallState>(successCallState()),
      refresh: (): Promise<void> => Promise.resolve(),
    };
    const { fixture } = await setup(
      [],
      [{ provide: AdminProjectNavigationPort, useValue: navigation }],
    );
    press('k', { ctrlKey: true });
    await fixture.whenStable();
    const [published, draft]: HTMLElement[] = [
      ...document.querySelectorAll<HTMLElement>('ui-command-group:nth-of-type(2) [role="option"]'),
    ];
    expect(published?.textContent?.trim()).toBe('Cadenway');
    expect(draft?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Movah Brouillon');
    expect(published?.querySelector('svg')?.innerHTML).not.toBe(
      draft?.querySelector('svg')?.innerHTML,
    );
  });

  it('recalls the palette keys in a footer bar under the list, flush with the panel', async () => {
    const { backend, fixture } = await setup();
    press('k', { ctrlKey: true });
    backend.expectOne('/api/content/admin/articles').flush({ member: [], totalItems: 0 });
    await flush();
    await fixture.whenStable();
    const panel: HTMLElement | null = document.querySelector('[aria-label="Palette de commandes"]');
    expect(panel?.className).toContain('[--dialog-inset:0px]');
    expect(panel?.className).toContain('sm:[--dialog-inset:0px]');
    expect(panel?.className).not.toContain('sm:[--dialog-inset:--spacing(8)]');
    // Anchored 15vh from the top, so that a shrinking result list never moves the input.
    expect(panel?.closest<HTMLElement>('.cdk-overlay-pane')?.style.marginTop).toBe('15vh');
    expect(panel?.querySelector('[data-slot="command-list"]')?.className).toContain(
      'max-h-[min(32rem,60dvh)]',
    );
    // The search row is the palette's header bar: same height, one hairline above the list.
    const search: Element | null | undefined = panel?.querySelector('ui-command-input');
    expect(search?.className).toContain('min-h-13');
    expect(search?.className).toContain('border-b');
    expect(panel?.querySelector('[data-slot="command-list"]')?.className).not.toContain('border-t');
    const footer: Element | null | undefined = panel?.querySelector(
      'ui-command + [data-slot="dialog-footer"]',
    );
    expect(footer?.getAttribute('data-variant')).toBe('bar');
    const hints: HTMLElement[] = [
      ...(footer?.querySelectorAll<HTMLElement>('[data-slot="kbd-hint"]') ?? []),
    ];
    expect(hints.map((hint) => hint.querySelector('.sr-only')?.textContent)).toEqual([
      'Flèches haut et bas\u00a0: Naviguer',
      'Entrée\u00a0: Ouvrir',
      'Échap\u00a0: Fermer',
      'Point d’interrogation\u00a0: Raccourcis',
    ]);
    expect(
      [...(hints[0]?.querySelectorAll('kbd[data-slot="kbd"]') ?? [])].map((kbd) => kbd.textContent),
    ).toEqual(['↑', '↓']);
    expect(hints[3]?.className).toContain('ml-auto');
    // Keyboard hints only: hidden on narrow, touch-first screens.
    expect(footer?.className).toContain('max-sm:hidden');
    // The hints add no tab stop: focus stays in the search field.
    expect(footer?.querySelector('button, a, [tabindex]')).toBeNull();
  });

  it('opens the keyboard shortcuts help from the command palette', async () => {
    const { backend, fixture } = await setup();
    press('k', { ctrlKey: true });
    backend.expectOne('/api/content/admin/articles').flush({ member: [], totalItems: 0 });
    await flush();
    await fixture.whenStable();
    [...document.querySelectorAll<HTMLElement>('[role="option"]')]
      .find((option) => option.textContent?.trim() === 'Raccourcis clavier')
      ?.click();
    await flush();
    await fixture.whenStable();
    expect(document.querySelector('[aria-label="Palette de commandes"]')).toBeNull();
    expect(help()).toBeDefined();
    TestBed.inject<HttpTestingController>(HttpTestingController).verify();
  });

  it('collapses the sidebar to a 49 px rail from the page trigger and back to its width', async () => {
    localStorage.setItem('portfolio.admin.layout.sidebar', '264');
    measureGroup(1440);
    const { fixture, root, trigger } = await openPage();
    const aside: HTMLElement = root.querySelector('aside') as HTMLElement;
    const flex: string = aside.style.flex;
    expect(trigger()?.getAttribute('aria-label')).toBe('Réduire la barre latérale');
    expect(trigger()?.getAttribute('aria-expanded')).toBe('true');
    expect(trigger()?.getAttribute('aria-controls')).toBe(aside.id);
    expect(trigger()?.getAttribute('aria-keyshortcuts')).toBe('[');
    expect(aside.hasAttribute('data-collapsible')).toBe(false);
    // The width animates with the duration tokens, never under reduced motion.
    expect(aside.className).toContain('data-[collapsible=icon]:flex-[0_0_49px]!');
    // Without its separator, the rail draws its own hairline.
    expect(aside.className).toContain('data-[collapsible=icon]:border-e');
    expect(aside.className).toContain('motion-safe:data-transitioning:transition-[flex]');
    expect(aside.className).toContain('motion-safe:data-transitioning:duration-(--dur-roll)');

    trigger()?.click();
    await fixture.whenStable();
    expect(aside.getAttribute('data-collapsible')).toBe('icon');
    expect(aside.hasAttribute('data-transitioning')).toBe(true);
    expect(root.querySelector('ui-resizable-handle')).toBeNull();
    expect(localStorage.getItem('portfolio.admin.layout.sidebar-collapsed')).toBe('true');
    expect(trigger()?.getAttribute('aria-label')).toBe('Déployer la barre latérale');
    expect(trigger()?.getAttribute('aria-expanded')).toBe('false');
    // The group keeps the stored width under the rail's important basis.
    expect(aside.style.flex).toBe(flex);

    // An entry's colour transition bubbling up does not end the sidebar's.
    transitionEnd(aside.querySelector('nav a') as Element, 'background-color');
    transitionEnd(aside, 'flex-grow');
    await fixture.whenStable();
    expect(aside.hasAttribute('data-transitioning')).toBe(true);
    transitionEnd(aside, 'flex-basis');
    await fixture.whenStable();
    expect(aside.hasAttribute('data-transitioning')).toBe(false);

    trigger()?.click();
    await fixture.whenStable();
    expect(aside.hasAttribute('data-collapsible')).toBe(false);
    expect(root.querySelector('ui-resizable-handle')).not.toBeNull();
    expect(aside.style.flex).toBe(flex);
    expect(localStorage.getItem('portfolio.admin.layout.sidebar-collapsed')).toBe('false');
    expect(trigger()?.getAttribute('aria-expanded')).toBe('true');
  });

  it('starts collapsed only from a stored true', async () => {
    localStorage.setItem('portfolio.admin.layout.sidebar-collapsed', 'true');
    const { root } = await setup();
    expect(root.querySelector('aside')?.hasAttribute('data-collapsible')).toBe(true);
    expect(root.querySelector('ui-resizable-handle')).toBeNull();
    TestBed.resetTestingModule();
    localStorage.setItem('portfolio.admin.layout.sidebar-collapsed', '"yes"');
    const again: Awaited<ReturnType<typeof setup>> = await setup();
    expect(again.root.querySelector('aside')?.hasAttribute('data-collapsible')).toBe(false);
  });

  it('toggles the sidebar on [ outside fields and dialogs, AltGr included', async () => {
    const { fixture, root } = await setup();
    const aside: HTMLElement = root.querySelector('aside') as HTMLElement;
    const field: HTMLInputElement = document.body.appendChild(document.createElement('input'));
    expect(press('[', {}, field).defaultPrevented).toBe(false);
    field.remove();
    const editor: HTMLElement = document.body.appendChild(document.createElement('div'));
    editor.setAttribute('contenteditable', '');
    expect(press('[', {}, editor).defaultPrevented).toBe(false);
    editor.remove();
    expect(press('[', { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(press('[', { metaKey: true }).defaultPrevented).toBe(false);
    expect(press('[', { repeat: true }).defaultPrevented).toBe(false);
    await fixture.whenStable();
    expect(aside.hasAttribute('data-collapsible')).toBe(false);

    expect(press('[').defaultPrevented).toBe(true);
    await fixture.whenStable();
    expect(aside.hasAttribute('data-collapsible')).toBe(true);
    // AltGr+5 on a French Windows keyboard reports Ctrl and Alt.
    expect(
      press('[', { ctrlKey: true, altKey: true, modifierAltGraph: true }).defaultPrevented,
    ).toBe(true);
    await fixture.whenStable();
    expect(aside.hasAttribute('data-collapsible')).toBe(false);
  });

  it('passes the rail and the unread count to the sidebar, and takes the shortcuts help from it', async () => {
    localStorage.setItem('portfolio.admin.layout.sidebar-collapsed', 'true');
    const { backend, fixture, root } = await setup();
    await TestBed.inject(Router).navigateByUrl('/admin/login');
    await fixture.whenStable();
    backend
      .expectOne((r) => r.url === '/api/contact/admin/messages')
      .flush({ member: [], totalItems: 3 });
    await flush();
    await fixture.whenStable();
    const aside: HTMLElement = root.querySelector('aside') as HTMLElement;
    expect(aside.className).toContain('group/sidebar');
    expect(
      aside.querySelector('a[href="/admin/messages"]')?.textContent?.replace(/\s+/g, ' ').trim(),
    ).toBe('Messages 3 non lus');
    const entry: HTMLElement | null = aside.querySelector('a[href="/admin/articles"]');
    entry?.dispatchEvent(new FocusEvent('focusin'));
    await fixture.whenStable();
    expect(document.querySelector('[role="tooltip"]')?.textContent?.trim()).toBe('Articles');
    entry?.dispatchEvent(new FocusEvent('focusout'));
    await fixture.whenStable();

    await chooseInWorkspaceMenu(fixture, aside, 'Raccourcis clavier');
    expect(help()).toBeDefined();
  });

  it('says in the sidebar that the articles of the palette are unavailable, and retries them', async () => {
    const { backend, fixture, root } = await setup();
    press('k', { ctrlKey: true });
    backend
      .expectOne('/api/content/admin/articles')
      .flush(null, { status: 500, statusText: 'Server Error' });
    await flush();
    await fixture.whenStable();
    expect(root.querySelector('aside [role="alert"]')?.textContent?.trim()).toBe(
      'Recherche d’articles indisponible.',
    );

    [...root.querySelectorAll<HTMLButtonElement>('aside button')]
      .find((button) => button.textContent?.trim() === 'Réessayer les articles')
      ?.click();
    backend.expectOne('/api/content/admin/articles').flush({ member: [], totalItems: 0 });
    await flush();
    await fixture.whenStable();
    expect(root.querySelector('aside [role="alert"]')).toBeNull();
  });
});

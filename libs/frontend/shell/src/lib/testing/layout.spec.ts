import type { Mock, MockInstance } from 'vitest';
import type { ThemeMode } from '@internal/web-shell/lib/theme/models/theme-mode/theme-mode.type';

import { provideAdminInboxSummary } from '@vfortin/contact-web-data-access/summary';
import { provideAdminProjectNavigation } from '@vfortin/content-web-data-access/navigation';
import { provideAdminSession } from '@vfortin/identity-web-data-access/session';
import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import localeFr from '@angular/common/locales/fr';
import {
  type TestRequest,
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import {
  ApplicationInitStatus,
  EnvironmentInjector,
  LOCALE_ID,
  PLATFORM_ID,
  runInInjectionContext,
} from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import {
  type Route,
  type Routes,
  Router,
  provideRouter,
  withComponentInputBinding,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  CONTENT_SNAPSHOTS,
  SiteSectionsService,
  provideContentSnapshots,
} from '@vfortin/content-web-data-access';
import { AdminLayoutComponent } from '@internal/web-shell/lib/admin/layouts/admin-layout/admin-layout.component';
import { IDENTITY_SECURITY_ROUTES } from '@vfortin/identity-web-feature';
import { ADMIN_PROTECTED_ROUTES } from '@internal/web-shell/lib/admin/admin-protected.routes';
import { ADMIN_ROUTES } from '@internal/web-shell/lib/admin/admin.routes';
import { AdminAuthLayoutComponent } from '@internal/web-shell/lib/admin/layouts/admin-auth-layout/admin-auth-layout.component';
import { APP_ROUTES } from '@internal/web-shell/lib/app.routes';
import { provideWebShell } from '@internal/web-shell/lib/provide-web-shell';
import { provideWebShellServer } from '@internal/web-shell/lib/provide-web-shell.server';
import { ThemeService } from '@internal/web-shell/lib/theme/theme.service';

/**
 * Constant snapshot
 *
 * @description
 * Minimal French content snapshot injected into layout tests so the shell can initialize without API calls.
 */
const snapshot: {
  locale: string;
  revision: number;
  profile: { heroIntro: string; aboutStatement: string; aboutLead: string; facts: never[] };
  projects: never[];
  timeline: never[];
  skills: never[];
  legal: Record<
    'notice' | 'privacy',
    { updatedOn: string; document: { type: 'doc'; content: { type: 'paragraph' }[] } }
  >;
} = {
  locale: 'fr',
  revision: 1,
  profile: { heroIntro: 'Intro.', aboutStatement: 'Phrase.', aboutLead: 'Lead.', facts: [] },
  projects: [],
  timeline: [],
  skills: [],
  legal: {
    notice: {
      updatedOn: '2026-11-02',
      document: { type: 'doc', content: [{ type: 'paragraph' }] },
    },
    privacy: {
      updatedOn: '2026-11-02',
      document: { type: 'doc', content: [{ type: 'paragraph' }] },
    },
  },
};

/**
 * Function serveProject
 *
 * @description
 * Serves the snapshot with one project, whose section the scroll spy can follow.
 *
 * @param {object} fields - Other fields of the snapshot to fill.
 */
function serveProject(fields: object = {}): void {
  const fr: object = {
    ...snapshot,
    projects: [
      {
        slug: 'library-trails',
        title: 'Library Trails',
        summary: 'Résumé.',
        lead: 'Intro.',
        periodLabel: '2026',
        client: '',
        role: '',
        place: '',
        siteUrl: null,
        techs: [],
        featured: true,
        article: { type: 'doc', content: [{ type: 'paragraph' }] },
        cover: null,
        seo: { title: null, description: null },
      },
    ],
    ...fields,
  };
  TestBed.overrideProvider(CONTENT_SNAPSHOTS, { useValue: { fr, en: { ...fr, locale: 'en' } } });
}

/**
 * Function flush
 *
 * @description
 * Advances one timer turn for browser work scheduled by the layout tests.
 *
 * @returns {Promise<void>} Resolves on the next timer turn.
 */
const flush: () => Promise<unknown> = (): Promise<unknown> =>
  new Promise((resolve) => setTimeout(resolve));

// The legal pages spell their date with the French locale data, which the French build registers.
registerLocaleData(localeFr);

/**
 * Function logOut
 *
 * @description
 * Opens the menu at the top of the sidebar and chooses « Se déconnecter ».
 *
 * @param {ComponentFixture<AdminLayoutComponent>} fixture - Rendered administration layout.
 * @returns {Promise<void>} Once the choice is made.
 */
async function logOut(fixture: ComponentFixture<AdminLayoutComponent>): Promise<void> {
  const root: HTMLElement = fixture.nativeElement;
  root.querySelector<HTMLButtonElement>('aside [data-slot="sidebar-header"] button')?.click();
  await fixture.whenStable();
  [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    .find((item: HTMLElement): boolean => !!item.textContent?.includes('déconnecter'))
    ?.click();
}

describe('SiteLayoutComponent', () => {
  beforeEach(() => {
    // jsdom has no modal dialogs.
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.setAttribute('open', '');
      },
    });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.removeAttribute('open');
        this.dispatchEvent(new Event('close'));
      },
    });
    TestBed.configureTestingModule({
      providers: [
        provideRouter(APP_ROUTES, withComponentInputBinding()),
        provideHttpClient(),
        { provide: LOCALE_ID, useValue: 'fr' },
        provideContentSnapshots({ fr: snapshot, en: { ...snapshot, locale: 'en' } }),
      ],
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
  });

  it('opens the mobile menu as a modal, locks the page and gives the focus back once closed', async () => {
    const harness: RouterTestingHarness = await RouterTestingHarness.create('/legal-notice');
    const doc: Document = harness.fixture.nativeElement.ownerDocument as Document;
    const button: HTMLButtonElement | null = doc.querySelector<HTMLButtonElement>(
      'button[aria-controls="site-menu"]',
    );
    button?.click();
    await harness.fixture.whenStable();
    expect(button?.getAttribute('aria-expanded')).toBe('true');
    expect(doc.documentElement.style.overflow).toBe('hidden');
    doc.querySelector<HTMLAnchorElement>('#site-menu a[href="/#contact"]')?.click();
    await harness.fixture.whenStable();
    expect(button?.getAttribute('aria-expanded')).toBe('false');
    expect(doc.documentElement.style.overflow).toBe('');
    expect(doc.activeElement).toBe(button);
  });

  it('links the optional sections and the questions only while the snapshot fills them, in page order', async () => {
    const harness: RouterTestingHarness = await RouterTestingHarness.create('/legal-notice');
    const doc: Document = harness.fixture.nativeElement.ownerDocument as Document;
    const links = (selector: string): string[] =>
      [...doc.querySelectorAll<HTMLAnchorElement>(selector)].map(
        (link: HTMLAnchorElement): string => link.getAttribute('href') ?? '',
      );
    expect(links('header a')).toEqual(['/', '/articles', '/#contact']);
    expect(links('footer a')).toEqual(['/articles', '/legal-notice', '/privacy']);

    TestBed.inject(SiteSectionsService).publish(['projects', 'skills', 'about', 'journey', 'faq']);
    await harness.fixture.whenStable();
    expect(links('header a')).toEqual([
      '/',
      '/#projects',
      '/#skills',
      '/#about',
      '/#journey',
      '/articles',
      '/#contact',
    ]);
    // The menu of a narrow page lists the same entries, the contact last.
    expect(links('#site-menu nav a')).toEqual([
      '/#projects',
      '/#skills',
      '/#about',
      '/#journey',
      '/articles',
      '/#contact',
    ]);
    expect(
      [...doc.querySelectorAll('header nav a')].map((link: Element): string | undefined =>
        link.textContent?.trim(),
      ),
    ).toEqual(['Projets', 'Ce que je fais', 'À propos', 'Parcours', 'Articles']);
    expect(links('footer a')).toEqual(['/articles', '/faq', '/legal-notice', '/privacy']);
  });

  it('leaves the contact to the menu on a page too narrow for the header link', async () => {
    const harness: RouterTestingHarness = await RouterTestingHarness.create('/legal-notice');
    const doc: Document = harness.fixture.nativeElement.ownerDocument as Document;
    const link: Element | null = doc.querySelector('header a[href="/#contact"]');
    expect(link?.textContent?.trim()).toBe('Me contacter');
    expect(link?.classList).toContain('@max-[23.4375rem]:hidden');
    expect(link?.classList).toContain('pointer-coarse:h-10');
    // The menu button and the entry that takes its place stay at every width under 1024 px.
    expect(doc.querySelector('button[aria-controls="site-menu"]')?.className).not.toContain(
      '@max-',
    );
    expect(doc.querySelector('#site-menu a[href="/#contact"]')?.textContent?.trim()).toBe(
      'Contact',
    );
  });

  it('makes the skip link an explicit keyboard stop before the public navigation', async () => {
    const harness: RouterTestingHarness = await RouterTestingHarness.create('/legal-notice');
    const doc: Document = harness.fixture.nativeElement.ownerDocument as Document;
    const skip: HTMLAnchorElement | null =
      doc.querySelector<HTMLAnchorElement>('a[href$="#content"]');
    expect(skip?.getAttribute('tabindex')).toBe('0');
    expect(skip?.textContent).toContain('Aller au contenu');
    expect(doc.getElementById('content')).not.toBeNull();
  });

  it('keeps the skip link on its own page, whose base would send a bare fragment to the home page', async () => {
    const harness: RouterTestingHarness = await RouterTestingHarness.create('/legal-notice');
    const doc: Document = harness.fixture.nativeElement.ownerDocument as Document;
    const skip = (): string | null =>
      doc.querySelector('a[href$="#content"]')?.getAttribute('href') ?? null;
    expect(skip()).toBe('/legal-notice#content');
    await harness.navigateByUrl('/privacy?from=footer#cookies');
    await harness.fixture.whenStable();
    expect(skip()).toBe('/privacy?from=footer#content');
  });

  it('names the current language in the footer menu of the English build', async () => {
    TestBed.overrideProvider(LOCALE_ID, { useValue: 'en-US' });
    const harness: RouterTestingHarness = await RouterTestingHarness.create('/legal-notice');
    const doc: Document = harness.fixture.nativeElement.ownerDocument as Document;
    const language: Element | null = doc.querySelector('footer ui-menu-select button');
    expect(language?.textContent?.trim()).toBe('English');
  });

  it('switches the theme from the footer menu', async () => {
    const harness: RouterTestingHarness = await RouterTestingHarness.create('/legal-notice');
    const theme: ThemeService = TestBed.inject<ThemeService>(ThemeService);
    const set: Mock<(mode: ThemeMode, origin?: Element | null) => void> = vi.spyOn(theme, 'set');
    const doc: Document = harness.fixture.nativeElement.ownerDocument as Document;
    const menu: Element | undefined = doc.querySelectorAll('footer ui-menu-select')[1];
    menu?.querySelector<HTMLButtonElement>('button')?.click();
    await harness.fixture.whenStable();
    menu?.querySelectorAll<HTMLElement>('[role="option"]')[2]?.click();
    await harness.fixture.whenStable();
    expect(set).toHaveBeenCalledWith('light', expect.any(HTMLButtonElement));
  });

  it('marks the home section under the reading band, one frame per burst', async () => {
    const root: HTMLElement = document.documentElement;
    vi.spyOn(root, 'scrollHeight', 'get').mockReturnValue(5000);
    const frame: Mock<
      ((callback: FrameRequestCallback) => number) & ((callback: FrameRequestCallback) => number)
    > = vi.spyOn(window, 'requestAnimationFrame');
    serveProject();
    const harness: RouterTestingHarness = await RouterTestingHarness.create('/');
    const doc: Document = harness.fixture.nativeElement.ownerDocument as Document;
    const projects: HTMLElement | null = doc.getElementById('projects');
    if (!projects) throw new Error('projects section missing');

    // Band at 40-45 % of the 768px jsdom viewport: 307px to 346px.
    vi.spyOn(projects, 'getBoundingClientRect').mockReturnValue({
      top: 200,
      bottom: 900,
    } as DOMRect);
    Object.defineProperty(window, 'scrollY', { value: 600, configurable: true });
    try {
      frame.mockClear();
      window.dispatchEvent(new Event('scroll'));
      const requested: number = frame.mock.calls.length;
      expect(requested).toBeGreaterThan(0);

      // A second event before the frame runs asks for no new frame.
      window.dispatchEvent(new Event('scroll'));
      expect(frame).toHaveBeenCalledTimes(requested);
      await new Promise((resolve) => requestAnimationFrame(resolve));
      await harness.fixture.whenStable();
      expect(doc.querySelector('header nav a[aria-current="true"]')?.getAttribute('href')).toBe(
        '/#projects',
      );
    } finally {
      Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
    }
  });

  it('marks no entry while the questions are read, which have none', async () => {
    vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(5000);
    const faq: { id: string; question: string; answer: string }[] = [
      { id: 'one', question: 'Une question ?', answer: 'Une réponse.' },
    ];
    serveProject({ faq });
    const harness: RouterTestingHarness = await RouterTestingHarness.create('/');
    const doc: Document = harness.fixture.nativeElement.ownerDocument as Document;
    const section = (id: string): HTMLElement => {
      const element: HTMLElement | null = doc.getElementById(id);
      if (!element) throw new Error(`${id} section missing`);
      return element;
    };
    const scroll = async (): Promise<void> => {
      window.dispatchEvent(new Event('scroll'));
      await new Promise((resolve) => requestAnimationFrame(resolve));
      await harness.fixture.whenStable();
    };
    const current = (): (string | null)[] =>
      [...doc.querySelectorAll('header a[aria-current="true"]')].map((link: Element) =>
        link.getAttribute('href'),
      );

    const projects: MockInstance<() => DOMRect> = vi
      .spyOn(section('projects'), 'getBoundingClientRect')
      .mockReturnValue({ top: 200, bottom: 900 } as DOMRect);
    await scroll();
    expect(current()).toEqual(['/#projects']);

    projects.mockReturnValue({ top: -900, bottom: -200 } as DOMRect);
    vi.spyOn(section('faq'), 'getBoundingClientRect').mockReturnValue({
      top: 200,
      bottom: 900,
    } as DOMRect);
    await scroll();
    expect(current()).toEqual([]);
  });

  it('closes the mobile menu once the window reaches the desktop layout', async () => {
    const harness: RouterTestingHarness = await RouterTestingHarness.create('/legal-notice');
    const doc: Document = harness.fixture.nativeElement.ownerDocument as Document;
    const button: HTMLButtonElement | null = doc.querySelector<HTMLButtonElement>(
      'button[aria-controls="site-menu"]',
    );
    button?.click();
    await harness.fixture.whenStable();
    expect(doc.querySelector('#site-menu')?.hasAttribute('open')).toBe(true);
    vi.spyOn(doc.documentElement, 'clientWidth', 'get').mockReturnValue(1280);
    window.dispatchEvent(new Event('resize'));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await harness.fixture.whenStable();
    expect(doc.querySelector('#site-menu')?.hasAttribute('open')).toBe(false);
    expect(button?.getAttribute('aria-expanded')).toBe('false');
    expect(doc.documentElement.style.overflow).toBe('');
  });

  it('offers the language and the theme as inline toggles in the modal menu', async () => {
    const harness: RouterTestingHarness = await RouterTestingHarness.create('/legal-notice');
    const doc: Document = harness.fixture.nativeElement.ownerDocument as Document;
    const set: MockInstance<ThemeService['set']> = vi
      .spyOn(TestBed.inject(ThemeService), 'set')
      .mockImplementation(() => undefined);
    const group: (label: string) => HTMLButtonElement[] = (label: string): HTMLButtonElement[] => [
      ...doc.querySelectorAll<HTMLButtonElement>(
        `#site-menu [role="group"][aria-label="${label}"] button`,
      ),
    ];
    expect(group('Langue').map((option) => option.getAttribute('aria-pressed'))).toEqual([
      'true',
      'false',
    ]);
    expect(group('Thème').map((option) => option.textContent?.trim())).toEqual([
      'Système',
      'Sombre',
      'Clair',
    ]);
    const light: HTMLButtonElement | undefined = group('Thème')[2];
    light?.click();
    expect(set).toHaveBeenCalledWith('light', light);
  });
});

describe('ThemeService view transition', () => {
  beforeEach(() => localStorage.clear());

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.documentElement.removeAttribute('data-theme');
    localStorage.clear();
  });

  it('opens the new theme in a circle from the menu that asked for it', async () => {
    vi.stubGlobal('matchMedia', (): { matches: boolean; addEventListener: () => undefined } => ({
      matches: false,
      addEventListener: (): undefined => undefined,
    }));
    let finish: () => void = (): void => undefined;
    const startViewTransition: Mock<(update: () => Promise<void>) => { finished: Promise<void> }> =
      vi.fn((update: () => Promise<void>) => {
        void update();
        return { finished: new Promise<void>((resolve) => (finish = resolve)) };
      });
    Object.defineProperty(document, 'startViewTransition', {
      value: startViewTransition,
      configurable: true,
    });
    try {
      const theme: ThemeService = TestBed.inject<ThemeService>(ThemeService);
      TestBed.tick();
      const origin: HTMLButtonElement = document.createElement('button');
      vi.spyOn(origin, 'getBoundingClientRect').mockReturnValue({
        left: 100,
        top: 40,
        width: 20,
        height: 10,
      } as DOMRect);
      theme.set('light', origin);
      const root: HTMLElement = document.documentElement;
      expect(startViewTransition).toHaveBeenCalledOnce();
      expect(root.style.getPropertyValue('--vt-x')).toBe('110px');
      expect(root.style.getPropertyValue('--vt-y')).toBe('45px');
      expect(root.hasAttribute('data-theme-vt')).toBe(true);
      expect(root.getAttribute('data-theme')).toBe('light');
      finish();
      await flush();
      expect(root.hasAttribute('data-theme-vt')).toBe(false);

      // Same rendering: no transition.
      theme.set('light', origin);
      expect(startViewTransition).toHaveBeenCalledOnce();
    } finally {
      Reflect.deleteProperty(document, 'startViewTransition');
    }
  });

  it('follows the device in system mode', () => {
    let listener: (event: { matches: boolean }) => void = (): void => undefined;
    vi.stubGlobal(
      'matchMedia',
      (): {
        matches: boolean;
        addEventListener: (
          _: string,
          callback: (event: { matches: boolean }) => void,
        ) => (event: { matches: boolean }) => void;
      } => ({
        matches: false,
        addEventListener: (
          _: string,
          callback: typeof listener,
        ): ((event: { matches: boolean }) => void) => (listener = callback),
      }),
    );
    const theme: ThemeService = TestBed.inject<ThemeService>(ThemeService);
    theme.set('system');
    TestBed.tick();
    expect(theme.theme()).toBe('dark');
    listener({ matches: true });
    TestBed.tick();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });
});

describe('admin area', () => {
  it('logs out and goes back to the login page', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'admin/login', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAdminInboxSummary(),
        provideAdminProjectNavigation(),
        provideAdminSession(),
      ],
    });
    const fixture: ComponentFixture<AdminLayoutComponent> =
      TestBed.createComponent(AdminLayoutComponent);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'noindex, nofollow',
    );
    await logOut(fixture);
    TestBed.inject<HttpTestingController>(HttpTestingController)
      .expectOne('/api/auth/logout')
      .flush(null, { status: 204, statusText: 'No Content' });
    await flush();
    await fixture.whenStable();
    expect(TestBed.inject<Router>(Router).url).toBe('/admin/login');
  });

  it('counts unread messages and opens a command palette on Ctrl+K', async () => {
    TestBed.configureTestingModule({
      providers: [
        // The French build, whose « Voir le site » opens `/` (the English one opens `/en/`).
        { provide: LOCALE_ID, useValue: 'fr' },
        provideRouter([{ path: 'admin/articles/:id', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAdminInboxSummary(),
        provideAdminProjectNavigation(),
        provideAdminSession(),
      ],
    });
    const backend: HttpTestingController =
      TestBed.inject<HttpTestingController>(HttpTestingController);
    const fixture: ComponentFixture<AdminLayoutComponent> =
      TestBed.createComponent(AdminLayoutComponent);
    const unread: () => TestRequest = (): TestRequest =>
      backend.expectOne((r) => r.url === '/api/contact/admin/messages');
    const first: TestRequest = unread();
    expect(first.request.params.get('status')).toBe('received');
    first.flush({ member: [], totalItems: 3 });
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('nav')?.textContent).toContain('3 non lus');

    const palette: () => Element | null = (): Element | null =>
      document.querySelector('[aria-label="Palette de commandes"]');
    const item: (label: string) => HTMLElement | undefined = (
      label: string,
    ): HTMLElement | undefined =>
      [...(palette()?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])].find(
        (option) => option.textContent?.trim() === label,
      );
    const press: () => KeyboardEvent = (): KeyboardEvent => {
      const event: KeyboardEvent = new KeyboardEvent('keydown', {
        key: 'k',
        ctrlKey: true,
        cancelable: true,
      });
      window.dispatchEvent(event);
      return event;
    };
    expect(press().defaultPrevented).toBe(true);
    press();
    backend.expectOne('/api/content/admin/articles').flush({
      member: [
        {
          id: 'p1',
          slug: 'library-trails',
          status: 'published',
          title: { fr: 'Library Trails', en: 'Library Trails' },
          version: 1,
          position: 0,
          summary: { fr: 'Summary' },
          lead: { fr: 'Lead' },
          period: { start: { year: 2026, month: null }, end: null },
          client: { fr: 'Client' },
          role: { fr: 'Role' },
          place: { fr: 'Place' },
          siteUrl: null,
          techs: [],
          featured: false,
          missing: [],
          article: { fr: { type: 'doc', content: [{ type: 'paragraph' }] } },
          cover: null,
          media: [],
        },
      ],
      totalItems: 1,
    });
    await flush();
    await fixture.whenStable();
    expect(document.querySelectorAll('[aria-label="Palette de commandes"]')).toHaveLength(1);
    expect(item('Library Trails')).toBeDefined();
    item('Library Trails')?.click();
    await flush();
    await fixture.whenStable();
    expect(TestBed.inject<Router>(Router).url).toBe('/admin/articles/p1');
    expect(palette()).toBeNull();
    unread().flush(null, { status: 500, statusText: 'Server Error' });
    await flush();
    await fixture.whenStable();
    expect(root.querySelector('nav')?.textContent).not.toContain('non lu');
    expect(root.querySelector('aside')?.textContent).not.toContain(
      'Nombre de messages indisponible.',
    );
    expect(root.querySelector('ui-toaster [role="alert"]')?.textContent).toContain(
      'Nombre de messages indisponible.',
    );

    const open: Mock<
      ((url?: string | URL, target?: string, features?: string) => WindowProxy | null) &
        ((url?: string | URL, target?: string, features?: string) => WindowProxy | null)
    > = vi.spyOn(window, 'open').mockReturnValue(null);
    [...root.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Rechercher'))
      ?.click();
    backend
      .expectOne('/api/content/admin/articles')
      .flush(null, { status: 500, statusText: 'Server Error' });
    await flush();
    await fixture.whenStable();
    expect(palette()?.textContent).not.toContain('Library Trails');
    item('Voir le site')?.click();
    expect(open).toHaveBeenCalledWith('/fr/', '_blank', 'noopener');
    await fixture.whenStable();
    expect(palette()).toBeNull();
    open.mockRestore();
  });

  it('reports a logout failure in a toast and retries before navigating', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'admin/login', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAdminInboxSummary(),
        provideAdminProjectNavigation(),
        provideAdminSession(),
      ],
    });
    const fixture: ComponentFixture<AdminLayoutComponent> =
      TestBed.createComponent(AdminLayoutComponent);
    const backend: HttpTestingController =
      TestBed.inject<HttpTestingController>(HttpTestingController);
    backend
      .expectOne((r) => r.url === '/api/contact/admin/messages')
      .flush({ member: [], totalItems: 0 });
    await fixture.whenStable();
    await logOut(fixture);
    backend.expectOne('/api/auth/logout').flush(null, { status: 503, statusText: 'Unavailable' });
    await flush();
    await fixture.whenStable();
    expect(TestBed.inject<Router>(Router).url).not.toBe('/admin/login');
    expect(document.querySelector('[data-slot="toast"][data-type="error"]')?.textContent).toContain(
      'La déconnexion n’a pas été confirmée. Réessayez.',
    );
    await logOut(fixture);
    backend.expectOne('/api/auth/logout').flush(null, { status: 204, statusText: 'No Content' });
    await flush();
    await fixture.whenStable();
    expect(TestBed.inject<Router>(Router).url).toBe('/admin/login');
  });

  it('guards the admin pages and loads them on demand', async () => {
    expect(ADMIN_ROUTES.map((route) => route.path)).toEqual(['login', 'oauth/authorize', '']);
    // The OAuth consent page (D45) and the protected layout both require the session.
    expect(ADMIN_ROUTES[1]?.canMatch).toHaveLength(1);
    expect(ADMIN_ROUTES[2]?.canMatch).toHaveLength(1);
    // The login and the consent render in the frame bearing the site mark, outside the admin layout.
    expect(ADMIN_ROUTES[0]?.component).toBe(AdminAuthLayoutComponent);
    expect(ADMIN_ROUTES[1]?.component).toBe(AdminAuthLayoutComponent);
    expect(ADMIN_ROUTES[2]?.component).toBeUndefined();
    const admin: Route | undefined = APP_ROUTES.find((route) => route.path === 'admin');
    let settled: boolean = false;
    // The router calls loadChildren in the route's injection context.
    const loaded: Promise<unknown> = Promise.resolve(
      runInInjectionContext(TestBed.inject(EnvironmentInjector), () => admin?.loadChildren?.()),
    ).then((routes) => {
      settled = true;
      return routes;
    });
    const link: HTMLLinkElement | null = document.head.querySelector('link[data-admin-stylesheet]');
    expect(link?.getAttribute('href')).toBe('admin.css');
    // The admin routes wait for their stylesheet, so no admin screen renders unstyled.
    await import('@internal/web-shell/lib/admin/admin.routes');
    await Promise.resolve();
    expect(settled).toBe(false);
    // jsdom fetches no stylesheet: give the link the parsed sheet the browser would have.
    if (link) Object.defineProperty(link, 'sheet', { value: { cssRules: { length: 1 } } });
    link?.dispatchEvent(new Event('load'));
    await expect(loaded).resolves.toBe(ADMIN_ROUTES);
    link?.remove();
  });

  it('mounts the owner security routes below the protected layout', () => {
    const children: Routes = ADMIN_PROTECTED_ROUTES[0]?.children ?? [];
    expect(children.map((route) => route.path)).toEqual([
      '',
      'dashboard',
      'projects',
      'projects/:id',
      'articles',
      'skills',
      'experiences',
      'education',
      'faq',
      'site',
      'information',
      'legal',
      'maintenance',
      'messages',
      'mails',
      'security',
      '**',
    ]);
    // The dashboard is the administration's landing page.
    expect(children[0]?.redirectTo).toBe('dashboard');
    expect(children.find((route) => route.path === 'security')?.children).toBe(
      IDENTITY_SECURITY_ROUTES,
    );
  });
});

describe('provideWebShell', () => {
  afterEach(() => document.documentElement.removeAttribute('data-app'));

  it('does not load public content or claim successful navigation during application initialization', async () => {
    const load: Mock<
      () => Promise<{
        locale: string;
        revision: number;
        profile: { heroIntro: string; aboutStatement: string; aboutLead: string; facts: never[] };
        projects: never[];
        timeline: never[];
        skills: never[];
      }>
    > = vi.fn(async () => snapshot);
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCALE_ID, useValue: 'fr' },
        provideWebShell({ contentSnapshot: load }),
      ],
    });
    await TestBed.inject<ApplicationInitStatus>(ApplicationInitStatus).donePromise;
    expect(load).not.toHaveBeenCalled();
    expect(document.documentElement.hasAttribute('data-app')).toBe(false);
  });

  it('leaves the theme.js marker alone when rendering on the server', async () => {
    const load: Mock<
      () => Promise<{
        locale: string;
        revision: number;
        profile: { heroIntro: string; aboutStatement: string; aboutLead: string; facts: never[] };
        projects: never[];
        timeline: never[];
        skills: never[];
      }>
    > = vi.fn(async () => snapshot);
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCALE_ID, useValue: 'fr' },
        { provide: PLATFORM_ID, useValue: 'server' },
        provideWebShell({ contentSnapshot: load }),
      ],
    });
    await TestBed.inject<ApplicationInitStatus>(ApplicationInitStatus).donePromise;
    expect(load).not.toHaveBeenCalled();
    expect(document.documentElement.hasAttribute('data-app')).toBe(false);
  });

  it('provides the server rendering on the server only', () => {
    expect(provideWebShellServer()).toBeTruthy();
  });
});

import type { Mock } from 'vitest';
import { Location } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { AdminSiteSettings } from '@vfortin/content-web-data-access/admin';
import { ConfirmDialogService, ToastService } from '@vfortin/ui';
import { ADMIN_SITE_ROUTES } from '@internal/content-web-feature-admin/lib/admin-site.routes';
import {
  siteDocument,
  siteSections,
  siteSettings,
} from '@internal/content-web-feature-admin/lib/testing/site-settings';

/**
 * Constant URL
 *
 * @description
 * Settings endpoint of the API.
 */
const URL: string = '/api/content/admin/site-settings';

/**
 * Constant MEDIA_URL
 *
 * @description
 * Upload endpoint of the API.
 */
const MEDIA_URL: string = '/api/content/admin/media';

/**
 * Constant STORED
 *
 * @description
 * Settings at version 4: a greeting, a French CV and a hidden section.
 */
const STORED: AdminSiteSettings = siteSettings({
  sections: siteSections({ about: { visible: false } }),
  copy: { 'hero.hello': { fr: 'Bonjour', en: 'Hello' } },
  cv: { fr: 'stored', en: null },
  media: [siteDocument('stored')],
  version: 4,
});

/**
 * Function flush
 *
 * @description
 * Yields one timer turn.
 *
 * @returns {Promise<unknown>} Completion after the next timer callback.
 */
const flush: () => Promise<unknown> = (): Promise<unknown> =>
  new Promise((resolve: (value: unknown) => void): ReturnType<typeof setTimeout> =>
    setTimeout(resolve),
  );

/**
 * Interface Opened
 *
 * @description
 * Harness of the opened page.
 */
interface Opened {
  readonly backend: HttpTestingController;
  readonly confirm: Mock<ConfirmDialogService['confirm']>;
  readonly root: () => HTMLElement;
  readonly settle: () => Promise<void>;
}

/**
 * Function open
 *
 * @description
 * Mounts the route as the shell does (`/admin/site`) and answers the read, or fails it with a 503 when
 * `stored` is `'error'`.
 *
 * @param {string} [query=''] - Query of the address.
 * @param {AdminSiteSettings | 'error'} [stored=STORED] - Settings the API answers, or `'error'`.
 *
 * @returns {Promise<Opened>} Harness.
 */
async function open(
  query: string = '',
  stored: AdminSiteSettings | 'error' = STORED,
): Promise<Opened> {
  const confirm: Mock<ConfirmDialogService['confirm']> = vi
    .fn<ConfirmDialogService['confirm']>()
    .mockResolvedValue(false);
  TestBed.configureTestingModule({
    providers: [
      { provide: LOCALE_ID, useValue: 'fr' },
      { provide: ConfirmDialogService, useValue: { confirm } },
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([
        { path: 'admin/site', children: ADMIN_SITE_ROUTES },
        { path: 'admin/faq', children: [] },
      ]),
    ],
  });
  const backend: HttpTestingController =
    TestBed.inject<HttpTestingController>(HttpTestingController);
  const harness: RouterTestingHarness = await RouterTestingHarness.create();
  // In the document, for its focus.
  document.body.append(harness.fixture.nativeElement as HTMLElement);
  await harness.navigateByUrl(`/admin/site${query}`);
  await flush();
  const settle = async (): Promise<void> => {
    await flush();
    await harness.fixture.whenStable();
  };
  const read: TestRequest = backend.expectOne({ method: 'GET', url: URL });
  if (stored === 'error')
    read.flush({ code: 'internal' }, { status: 503, statusText: 'Unavailable' });
  else read.flush(stored);
  await settle();
  return {
    backend,
    confirm,
    root: (): HTMLElement => harness.routeNativeElement as HTMLElement,
    settle,
  };
}

/**
 * Function text
 *
 * @description
 * Text of an element on one line.
 *
 * @param {Element | null | undefined} element - Element.
 *
 * @returns {string | undefined} Text.
 */
const text = (element: Element | null | undefined): string | undefined =>
  element?.textContent?.replace(/[ \n]+/g, ' ').trim();

/**
 * Function tab
 *
 * @description
 * Tab of the header by its place.
 *
 * @param {Opened} page - Harness.
 * @param {number} index - Place.
 *
 * @returns {HTMLElement} The tab.
 */
function tab(page: Opened, index: number): HTMLElement {
  const found: HTMLElement | undefined = [
    ...page.root().querySelectorAll<HTMLElement>('ui-page-header [role="tab"]'),
  ][index];
  if (!found) throw new Error(`tab ${index} missing`);
  return found;
}

/**
 * Function tabs
 *
 * @description
 * Names of the tabs, the selected one between brackets.
 *
 * @param {Opened} page - Harness.
 *
 * @returns {string[]} Names.
 */
const tabs = (page: Opened): string[] =>
  [0, 1, 2, 3].map((index: number): string =>
    tab(page, index).getAttribute('aria-selected') === 'true'
      ? `[${text(tab(page, index))}]`
      : `${text(tab(page, index))}`,
  );

/**
 * Function type
 *
 * @description
 * Types a text into a field.
 *
 * @param {Opened} page - Harness.
 * @param {string} id - Id of the field, without its `edit-site-`.
 * @param {string} value - Text.
 *
 * @returns {Promise<void>} Completion.
 */
async function type(page: Opened, id: string, value: string): Promise<void> {
  const field: HTMLInputElement | null = page.root().querySelector(`#edit-site-${id}`);
  if (!field) throw new Error(`${id} missing`);
  field.value = value;
  field.dispatchEvent(new Event('input'));
  await page.settle();
}

/**
 * Function press
 *
 * @description
 * Clicks a button of the page by its text.
 *
 * @param {Opened} page - Harness.
 * @param {string} label - Text.
 *
 * @returns {Promise<void>} Completion.
 */
async function press(page: Opened, label: string): Promise<void> {
  const found: HTMLButtonElement | undefined = [
    ...page.root().querySelectorAll<HTMLButtonElement>('button'),
  ].find((button: HTMLButtonElement): boolean => text(button) === label);
  if (!found) throw new Error(`${label} missing`);
  found.click();
  await page.settle();
}

/**
 * Function save
 *
 * @description
 * Submits the form of the page.
 *
 * @param {Opened} page - Harness.
 *
 * @returns {Promise<void>} Completion.
 */
async function save(page: Opened): Promise<void> {
  page.root().querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
  await page.settle();
}

/**
 * Function saveStatus
 *
 * @description
 * Text of the live region of the save bar, empty while the bar is away.
 *
 * @param {Opened} page - Harness.
 *
 * @returns {string | undefined} Text.
 */
const saveStatus = (page: Opened): string | undefined =>
  text(page.root().querySelector('[role="status"][data-slot="save-status"]'));

/** Types and messages of the toasts. */
const toasts: () => string[][] = (): string[][] =>
  TestBed.inject<ToastService>(ToastService)
    .toasts()
    .map((toast): string[] => [toast.type, toast.message]);

// Each test renders the four tabs of the page, slow to do in a DOM without layout when the machine is busy.
describe('ADMIN_SITE_ROUTES', { timeout: 20_000 }, (): void => {
  // The page is lazy: what its first load compiles does not count in the time of a test.
  beforeAll(async (): Promise<void> => {
    await import('@internal/content-web-feature-admin/lib/ui/pages/admin-site-page/admin-site-page.component');
  }, 60_000);

  afterEach((): void => {
    TestBed.inject<HttpTestingController>(HttpTestingController).verify();
    document.body.replaceChildren();
  });

  it('shows the stored settings under four tabs, with nothing to save', async (): Promise<void> => {
    const page: Opened = await open();
    expect(text(page.root().querySelector('h1'))).toBe('Site');
    expect(text(page.root().querySelector('[data-slot="page-header-meta"]'))).toBe('Version 4');
    expect(tabs(page)).toEqual(['[Accueil]', 'Textes', 'Référencement', 'CV et disponibilité']);
    expect(page.root().querySelector<HTMLInputElement>('#edit-site-hero-hello-fr')?.value).toBe(
      'Bonjour',
    );
    expect(text(page.root().querySelector('#edit-site-section-about-toggle'))).toBe(
      'À propos Masquée',
    );
    expect(saveStatus(page)).toBe('');
    expect(page.root().querySelector('button[type="submit"]')).toBeNull();
  });

  it('saves the four tabs at once with If-Match, an empty text left to the site', async (): Promise<void> => {
    const page: Opened = await open();
    await type(page, 'hero-hello-fr', '');
    await type(page, 'hero-hello-en', '');
    await type(page, 'availability-fr', ' Disponible ');
    await type(page, 'availability-en', 'Available');
    expect(saveStatus(page)).toBe('Modifications non enregistrées');
    await save(page);
    const put: TestRequest = page.backend.expectOne({ method: 'PUT', url: URL });
    expect(put.request.headers.get('if-match')).toBe('"4"');
    expect(put.request.body).toEqual({
      sections: STORED.sections,
      copy: {},
      heroTechs: [],
      socialImage: null,
      cv: { fr: 'stored', en: null },
      availability: { text: { fr: 'Disponible', en: 'Available' }, until: null },
    });
    put.flush({
      ...STORED,
      copy: {},
      availability: { text: { fr: 'Disponible', en: 'Available' }, until: null },
      version: 5,
    });
    await page.settle();
    expect(text(page.root().querySelector('[data-slot="page-header-meta"]'))).toBe('Version 5');
    // The save bar says it: no toast repeats it.
    expect(saveStatus(page)).toBe('Enregistré');
    expect(toasts()).toEqual([]);
  });

  it('keeps the tab in the address, without a history entry nor a question', async (): Promise<void> => {
    const page: Opened = await open('?tab=cv');
    const location: Location = TestBed.inject<Location>(Location);
    const router: Router = TestBed.inject<Router>(Router);
    expect(tabs(page)[3]).toBe('[CV et disponibilité]');
    await type(page, 'availability-fr', 'Disponible');
    const pushed: Mock<Location['go']> = vi.spyOn(location, 'go');
    for (const [index, url] of [
      [1, '/admin/site?tab=texts'],
      [0, '/admin/site'],
      [2, '/admin/site?tab=seo'],
    ] as const) {
      tab(page, index).click();
      await page.settle();
      expect(router.url).toBe(url);
      expect(tabs(page)[index]).toMatch(/^\[/);
    }
    expect(pushed).not.toHaveBeenCalled();
    expect(page.confirm).not.toHaveBeenCalled();
    // The address leads as well: a link to another tab of the open page.
    await router.navigateByUrl('/admin/site?tab=nope');
    await page.settle();
    expect(tabs(page)[0]).toBe('[Accueil]');
    expect(page.root().querySelector<HTMLInputElement>('#edit-site-availability-fr')?.value).toBe(
      'Disponible',
    );
  });

  it('gives the focus to the tab that a control of another one opens', async (): Promise<void> => {
    const page: Opened = await open();
    page.root().querySelector<HTMLButtonElement>('button[data-slot="section-content"]')?.click();
    await page.settle();
    expect(tabs(page)[1]).toBe('[Textes]');
    expect(document.activeElement).toBe(tab(page, 1));
  });

  it('refuses an incomplete text before sending: the tab opens, says it, and is in the address', async (): Promise<void> => {
    const page: Opened = await open('?tab=cv');
    await type(page, 'section-projects-title-fr', 'Travaux');
    await save(page);
    page.backend.expectNone({ method: 'PUT', url: URL });
    expect(tabs(page)[0]).toBe('[Accueil (à corriger)]');
    expect(TestBed.inject<Router>(Router).url).toBe('/admin/site');
    expect(document.activeElement?.id).toBe('edit-site-section-projects-title-en');
    await type(page, 'section-projects-title-en', 'Work');
    expect(tabs(page)[0]).toBe('[Accueil]');
  });

  it('sends a CV, and says it is refused when the service has lost it since', async (): Promise<void> => {
    const page: Opened = await open('?tab=cv');
    const picker: HTMLInputElement | null = page.root().querySelector('#edit-site-cv-en-file');
    if (!picker) throw new Error('picker missing');
    const file: File = new File(['%PDF'], 'cv-en.pdf', { type: 'application/pdf' });
    Object.defineProperty(picker, 'files', { value: [file] });
    picker.dispatchEvent(new Event('change'));
    await page.settle();
    // Leaving now would lose it: the page counts it as a change.
    const unload: Event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);
    const upload: TestRequest = page.backend.expectOne({ method: 'POST', url: MEDIA_URL });
    expect((upload.request.body as FormData).get('file')).toEqual(file);
    upload.flush(siteDocument('sent'));
    await page.settle();
    await save(page);
    const put: TestRequest = page.backend.expectOne({ method: 'PUT', url: URL });
    expect((put.request.body as AdminSiteSettings).cv).toEqual({ fr: 'stored', en: 'sent' });
    put.flush(
      { code: 'content.media-not-found', title: 'Media not found' },
      { status: 422, statusText: 'Unprocessable Entity' },
    );
    await page.settle();
    expect(tabs(page)[3]).toBe('[CV et disponibilité (à corriger)]');
    expect(text(page.root().querySelector('#edit-site-cv-en-error'))).toBe(
      'Ce fichier n’est plus utilisable. Envoyez-le de nouveau.',
    );
    expect(page.root().querySelector('#edit-site-cv-fr-error')).toBeNull();
    expect(toasts()).toEqual([['error', 'La demande a été refusée.']]);
  });

  it('puts a refused field in its place, with its message', async (): Promise<void> => {
    const page: Opened = await open('?tab=cv');
    await type(page, 'notFound-title-fr', 'Perdu');
    await type(page, 'notFound-title-en', 'Lost');
    await save(page);
    page.backend.expectOne({ method: 'PUT', url: URL }).flush(
      {
        code: 'validation',
        errors: [{ field: 'copy.notFound.title.en', message: 'Texte refusé.' }],
      },
      { status: 422, statusText: 'Unprocessable Entity' },
    );
    await page.settle();
    expect(tabs(page)[1]).toBe('[Textes (à corriger)]');
    expect(document.activeElement?.id).toBe('edit-site-notFound-title-en');
    expect(page.root().textContent).toContain('Texte refusé.');
  });

  it('shows the conflict of a stale version, keeps the values, and reloads on demand', async (): Promise<void> => {
    const page: Opened = await open();
    await type(page, 'hero-hello-fr', 'Salut');
    await save(page);
    page.backend
      .expectOne({ method: 'PUT', url: URL })
      .flush(
        { code: 'content.version-mismatch', title: 'Stale' },
        { status: 412, statusText: 'Precondition Failed' },
      );
    await page.settle();
    const conflict: string = 'Les réglages du site ont été modifiés ailleurs';
    expect(page.root().textContent).toContain(conflict);
    expect(toasts()).toEqual([]);
    expect(page.root().querySelector<HTMLInputElement>('#edit-site-hero-hello-fr')?.value).toBe(
      'Salut',
    );
    await press(page, 'Recharger');
    page.backend.expectOne({ method: 'GET', url: URL }).flush({ ...STORED, version: 6 });
    await page.settle();
    expect(page.root().textContent).not.toContain(conflict);
    expect(page.root().querySelector<HTMLInputElement>('#edit-site-hero-hello-fr')?.value).toBe(
      'Bonjour',
    );
    expect(text(page.root().querySelector('[data-slot="page-header-meta"]'))).toBe('Version 6');
  });

  it('toasts a failed save and keeps what was written', async (): Promise<void> => {
    const page: Opened = await open();
    await type(page, 'hero-hello-fr', 'Salut');
    await save(page);
    page.backend
      .expectOne({ method: 'PUT', url: URL })
      .flush({ code: 'internal' }, { status: 500, statusText: 'Server Error' });
    await page.settle();
    expect(toasts()).toEqual([['error', 'Le service ne répond pas. Réessayez dans un moment.']]);
    expect(saveStatus(page)).toBe('Modifications non enregistrées');
    expect(tabs(page)[0]).toBe('[Accueil]');
  });

  it('offers to retry a failed read', async (): Promise<void> => {
    const page: Opened = await open('', 'error');
    expect(page.root().textContent).toContain('Impossible de charger les réglages du site');
    await press(page, 'Réessayer');
    page.backend.expectOne({ method: 'GET', url: URL }).flush(STORED);
    await page.settle();
    expect(page.root().querySelector('#edit-site-form')).not.toBeNull();
  });

  it('leaves without a question while nothing changed', async (): Promise<void> => {
    const page: Opened = await open();
    expect(await TestBed.inject<Router>(Router).navigateByUrl('/admin/faq')).toBe(true);
    expect(page.confirm).not.toHaveBeenCalled();
  });

  it('asks before leaving with changes', async (): Promise<void> => {
    const page: Opened = await open();
    const router: Router = TestBed.inject<Router>(Router);
    await type(page, 'hero-hello-fr', 'Salut');
    expect(await router.navigateByUrl('/admin/faq')).toBe(false);
    expect(page.confirm).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ title: 'Quitter sans enregistrer\u00a0?' }),
    );
    page.confirm.mockResolvedValue(true);
    expect(await router.navigateByUrl('/admin/faq')).toBe(true);
  });

  it('guards unsaved changes on unload and saves them with Ctrl+S', async (): Promise<void> => {
    const page: Opened = await open();
    const clean: Event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true }));
    await page.settle();
    page.backend.expectNone({ method: 'PUT', url: URL });
    await type(page, 'hero-hello-fr', 'Salut');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true }));
    await page.settle();
    const put: TestRequest = page.backend.expectOne({ method: 'PUT', url: URL });
    // Nothing leaves while it is written.
    expect(await TestBed.inject<Router>(Router).navigateByUrl('/admin/faq')).toBe(false);
    expect(page.confirm).not.toHaveBeenCalled();
    put.flush({ ...STORED, copy: { 'hero.hello': { fr: 'Salut', en: 'Hello' } }, version: 5 });
    await page.settle();
    expect(saveStatus(page)).toBe('Enregistré');
  });
});

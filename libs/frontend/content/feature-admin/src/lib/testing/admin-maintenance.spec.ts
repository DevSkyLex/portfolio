import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { LOCALE_ID, type Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { AdminMaintenance } from '@vfortin/content-web-data-access/admin';
import { ConfirmDialogService, ToastService } from '@vfortin/ui';
import { ADMIN_MAINTENANCE_ROUTES } from '@internal/content-web-feature-admin/lib/admin-maintenance.routes';

/**
 * Constant URL
 *
 * @description
 * Maintenance endpoint of the API.
 */
const URL: string = '/api/content/admin/maintenance';

/**
 * Function setting
 *
 * @description
 * Setting as the API answers it.
 *
 * @param {boolean} enabled - Switch state.
 * @param {number} version - Version.
 * @param {AdminMaintenance['message']} message - Message.
 *
 * @returns {AdminMaintenance} Setting.
 */
const setting = (
  enabled: boolean,
  version: number,
  message: AdminMaintenance['message'] = { fr: '' },
): AdminMaintenance => ({ enabled, message, version });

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
  readonly root: () => HTMLElement;
  readonly settle: () => Promise<void>;
}

/**
 * Function open
 *
 * @description
 * Mounts the route as the shell does (`/admin/maintenance`) and answers the read, or fails it with
 * a 500 when `stored` is `'error'`.
 *
 * @param {AdminMaintenance | 'error'} stored - Setting the API answers, or `'error'`.
 * @param {Provider[]} providers - Extra providers.
 *
 * @returns {Promise<Opened>} Harness.
 */
async function open(
  stored: AdminMaintenance | 'error',
  providers: Provider[] = [],
): Promise<Opened> {
  TestBed.configureTestingModule({
    providers: [
      { provide: LOCALE_ID, useValue: 'fr' },
      ...providers,
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([{ path: 'admin/maintenance', children: ADMIN_MAINTENANCE_ROUTES }]),
    ],
  });
  const backend: HttpTestingController =
    TestBed.inject<HttpTestingController>(HttpTestingController);
  const harness: RouterTestingHarness = await RouterTestingHarness.create();
  await harness.navigateByUrl('/admin/maintenance');
  await flush();
  const settle = async (): Promise<void> => {
    await flush();
    await harness.fixture.whenStable();
  };
  const read: TestRequest = backend.expectOne({ method: 'GET', url: URL });
  if (stored === 'error') {
    read.flush({ code: 'internal' }, { status: 500, statusText: 'Server Error' });
  } else {
    read.flush(stored);
  }
  await settle();
  return { backend, root: (): HTMLElement => harness.routeNativeElement as HTMLElement, settle };
}

/**
 * Function type
 *
 * @description
 * Types a value into the visible message.
 *
 * @param {Opened} opened - Harness.
 * @param {string} value - Text.
 *
 * @returns {Promise<void>} Completion.
 */
async function type(opened: Opened, value: string): Promise<void> {
  const textarea: HTMLTextAreaElement | null = opened.root().querySelector('textarea');
  if (!textarea) throw new Error('message missing');
  textarea.value = value;
  textarea.dispatchEvent(new Event('input'));
  await opened.settle();
}

/**
 * Function submit
 *
 * @description
 * Clicks « Enregistrer ».
 *
 * @param {Opened} opened - Harness.
 *
 * @returns {Promise<void>} Completion.
 */
async function submit(opened: Opened): Promise<void> {
  opened.root().querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
  await opened.settle();
}

/**
 * Function saveStatus
 *
 * @description
 * Text of the save bar's live region, empty while the bar is away.
 *
 * @param {HTMLElement} root - Page.
 *
 * @returns {string | undefined} Text.
 */
const saveStatus = (root: HTMLElement): string | undefined =>
  root.querySelector('[role="status"][data-slot="save-status"]')?.textContent?.trim();

/**
 * Function siteState
 *
 * @description
 * Text of the badge beside the switch: the stored state of the public site.
 *
 * @param {HTMLElement} root - Page.
 *
 * @returns {string | undefined} Text.
 */
const siteState = (root: HTMLElement): string | undefined =>
  root.querySelector('[data-slot="badge"]')?.textContent?.trim();

describe('ADMIN_MAINTENANCE_ROUTES', (): void => {
  afterEach((): void => {
    TestBed.inject<HttpTestingController>(HttpTestingController).verify();
  });

  it('shows the stored state as a badge, the switch and the empty message', async (): Promise<void> => {
    const opened: Opened = await open(setting(false, 2));
    const root: HTMLElement = opened.root();
    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Maintenance');
    expect(root.querySelector('[data-slot="page-header-meta"]')?.textContent?.trim()).toBe(
      'Version 2',
    );
    expect(siteState(root)).toBe('Site en ligne');
    const toggle: HTMLButtonElement | null = root.querySelector('button[role="switch"]');
    expect(toggle?.getAttribute('aria-checked')).toBe('false');
    expect(root.querySelector('label[for="maintenance-enabled"]')?.textContent?.trim()).toBe(
      'Mode maintenance',
    );
    // The switch reads the stored state, then what it does.
    expect(
      toggle
        ?.getAttribute('aria-describedby')
        ?.split(' ')
        .map((id: string): string | undefined => root.querySelector(`#${id}`)?.textContent?.trim()),
    ).toEqual(['Site en ligne', expect.stringContaining('toutes les pages publiques')]);
    expect(root.querySelector('textarea')?.value).toBe('');
    // Nothing to save: the save bar is away.
    expect(saveStatus(root)).toBe('');
    expect(root.querySelector('button[type="submit"]')).toBeNull();
  });

  it('titles the message once, optional: no language is marked while both are empty', async (): Promise<void> => {
    const opened: Opened = await open(setting(false, 2));
    const root: HTMLElement = opened.root();
    expect(
      [...root.querySelectorAll('h2')].map((title: Element): string | undefined =>
        title.textContent?.trim(),
      ),
    ).toEqual(['État du site', 'Écran de maintenance']);
    const languages = (): (string | undefined)[] =>
      [...root.querySelectorAll('[aria-label="Langue du champ Message"] button')].map(
        (choice: Element): string | undefined => choice.textContent?.replace(/\s+/g, ' ').trim(),
      );
    expect(languages().join()).not.toContain('à compléter');
    expect(root.querySelector('textarea')?.getAttribute('aria-required')).toBeNull();
    // Once written in French, the English version is worth completing.
    await type(opened, 'Retour à 14 h.');
    expect(languages()[0]).not.toContain('à compléter');
    expect(languages()[1]).toContain('à compléter');
  });

  it('says what else the screen shows, with a link to the page that holds it', async (): Promise<void> => {
    const opened: Opened = await open(setting(false, 2));
    const links: HTMLAnchorElement[] = [
      ...opened.root().querySelectorAll<HTMLAnchorElement>('#maintenance-screen ~ p a'),
    ];
    expect(
      links.map((link: HTMLAnchorElement): (string | null | undefined)[] => [
        link.textContent?.trim(),
        link.getAttribute('href'),
      ]),
    ).toEqual([
      ['Informations', '/admin/information'],
      ['Site', '/admin/site?tab=texts'],
    ]);
  });

  it('switches the maintenance on with a message, saving with If-Match', async (): Promise<void> => {
    const opened: Opened = await open(setting(false, 2));
    opened.root().querySelector<HTMLButtonElement>('button[role="switch"]')?.click();
    await opened.settle();
    // The badge keeps the stored state: the site only changes with the save.
    expect(siteState(opened.root())).toBe('Site en ligne');
    expect(saveStatus(opened.root())).toBe('Modifications non enregistrées');
    await type(opened, '  Retour à 14 h. ');
    await submit(opened);
    const put: TestRequest = opened.backend.expectOne({ method: 'PUT', url: URL });
    expect(put.request.headers.get('if-match')).toBe('"2"');
    expect(put.request.body).toEqual({ enabled: true, message: { fr: 'Retour à 14 h.' } });
    put.flush(setting(true, 3, { fr: 'Retour à 14 h.' }));
    await opened.settle();
    expect(siteState(opened.root())).toBe('Site en maintenance');
    // The badge and the save bar say it: no toast repeats it.
    expect(saveStatus(opened.root())).toBe('Enregistré');
    expect(TestBed.inject<ToastService>(ToastService).toasts()).toEqual([]);
  });

  it('refuses a message over 500 characters before sending', async (): Promise<void> => {
    const opened: Opened = await open(setting(true, 4));
    await type(opened, 'x'.repeat(501));
    await submit(opened);
    opened.backend.expectNone({ method: 'PUT', url: URL });
    expect(opened.root().textContent).toContain('500 caractères maximum.');
    expect(document.activeElement?.id).toBe('maintenance-message-fr');
  });

  it('shows the conflict of a stale version and reloads it', async (): Promise<void> => {
    const opened: Opened = await open(setting(true, 4));
    opened.root().querySelector<HTMLButtonElement>('button[role="switch"]')?.click();
    await opened.settle();
    await submit(opened);
    opened.backend
      .expectOne({ method: 'PUT', url: URL })
      .flush(
        { code: 'content.version-mismatch', title: 'Stale' },
        { status: 412, statusText: 'Precondition Failed' },
      );
    await opened.settle();
    expect(opened.root().textContent).toContain(
      'La maintenance a été modifiée ailleurs depuis son ouverture.',
    );
    const reload: HTMLButtonElement | undefined = [
      ...opened.root().querySelectorAll<HTMLButtonElement>('button'),
    ].find((button: HTMLButtonElement): boolean => button.textContent?.trim() === 'Recharger');
    reload?.click();
    await opened.settle();
    opened.backend.expectOne({ method: 'GET', url: URL }).flush(setting(false, 5));
    await opened.settle();
    expect(opened.root().textContent).not.toContain('modifiée ailleurs');
    expect(opened.root().textContent).toContain('Version 5');
  });

  it('switches the maintenance off and says the public site is online', async (): Promise<void> => {
    const opened: Opened = await open(setting(true, 6, { fr: 'Retour à 14 h.' }));
    opened.root().querySelector<HTMLButtonElement>('button[role="switch"]')?.click();
    await opened.settle();
    await submit(opened);
    const put: TestRequest = opened.backend.expectOne({ method: 'PUT', url: URL });
    expect(put.request.body).toEqual({ enabled: false, message: { fr: 'Retour à 14 h.' } });
    put.flush(setting(false, 7, { fr: 'Retour à 14 h.' }));
    await opened.settle();
    expect(siteState(opened.root())).toBe('Site en ligne');
    expect(saveStatus(opened.root())).toBe('Enregistré');
    expect(TestBed.inject<ToastService>(ToastService).toasts()).toEqual([]);
  });

  it('toasts a refused save without showing a conflict', async (): Promise<void> => {
    const opened: Opened = await open(setting(false, 2));
    opened.root().querySelector<HTMLButtonElement>('button[role="switch"]')?.click();
    await opened.settle();
    await submit(opened);
    opened.backend
      .expectOne({ method: 'PUT', url: URL })
      .flush({ code: 'internal' }, { status: 500, statusText: 'Server Error' });
    await opened.settle();
    expect(TestBed.inject<ToastService>(ToastService).toasts()[0]?.type).toBe('error');
    expect(opened.root().textContent).not.toContain('modifiée ailleurs');
  });

  it('forgets a refused save once its changes are given up', async (): Promise<void> => {
    const opened: Opened = await open(setting(true, 4, { fr: 'Retour à 14 h.' }), [
      {
        provide: ConfirmDialogService,
        useValue: { confirm: (): Promise<boolean> => Promise.resolve(true) },
      },
    ]);
    const root: HTMLElement = opened.root();
    root.querySelector<HTMLButtonElement>('button[role="switch"]')?.click();
    await opened.settle();
    await submit(opened);
    opened.backend.expectOne({ method: 'PUT', url: URL }).flush(
      {
        code: 'content.invalid-value',
        errors: [{ field: 'message.fr', message: 'Texte refusé.' }],
      },
      { status: 422, statusText: 'Unprocessable Entity' },
    );
    await opened.settle();
    expect(root.textContent).toContain('Texte refusé.');
    [...root.querySelectorAll<HTMLButtonElement>('button')]
      .find((button: HTMLButtonElement): boolean => button.textContent?.trim() === 'Abandonner')
      ?.click();
    await opened.settle();
    expect(saveStatus(root)).toBe('');
    expect(root.textContent).not.toContain('Texte refusé.');
    expect(root.querySelector('[aria-invalid="true"]')).toBeNull();
  });

  it('offers to retry a failed read', async (): Promise<void> => {
    const opened: Opened = await open('error');
    const retry: HTMLButtonElement | undefined = [
      ...opened.root().querySelectorAll<HTMLButtonElement>('button'),
    ].find((button: HTMLButtonElement): boolean => button.textContent?.trim() === 'Réessayer');
    expect(retry).toBeDefined();
    retry?.click();
    await opened.settle();
    opened.backend.expectOne({ method: 'GET', url: URL }).flush(setting(false, 3));
    await opened.settle();
    expect(opened.root().querySelector('button[role="switch"]')).not.toBeNull();
  });

  it('guards unsaved changes on unload and saves them with Ctrl+S', async (): Promise<void> => {
    const opened: Opened = await open(setting(false, 2));
    const clean: Event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
    opened.root().querySelector<HTMLButtonElement>('button[role="switch"]')?.click();
    await opened.settle();
    const dirty: Event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true }));
    await opened.settle();
    opened.backend.expectOne({ method: 'PUT', url: URL }).flush(setting(true, 3));
    await opened.settle();
  });
});

import { provideHttpClient } from '@angular/common/http';
import {
  type TestRequest,
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DialogService, ToastService } from '@vfortin/ui';
import type { Mock } from 'vitest';
import { IDENTITY_SECURITY_ROUTES } from '@internal/identity-web-feature/lib/identity-security.routes';
import { SecurityPageComponent } from '@internal/identity-web-feature/lib/ui/pages/security-page/security-page.component';
import { ConnectedApplicationsSectionComponent } from '@internal/identity-web-feature/lib/ui/sections/connected-applications-section/connected-applications-section.component';

/**
 * Component ConnectedApplicationsSectionStubComponent
 * @class ConnectedApplicationsSectionStubComponent
 *
 * @description
 * Stands for the « Applications connectées » section, which owns its store, requests and spec.
 */
@Component({
  selector: 'identity-connected-applications-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '',
})
class ConnectedApplicationsSectionStubComponent {}

/**
 * Constant SECRET
 *
 * @description
 * Pending secret of the contract fixture.
 */
const SECRET: string = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';

/**
 * Constant URI
 *
 * @description
 * Provisioning URI of the contract fixture.
 */
const URI: string = `otpauth://totp/Portfolio:admin%40example.test?secret=${SECRET}&issuer=Portfolio`;

/**
 * Function flush
 *
 * @description
 * Advances one timer turn so promise continuations, overlays and change detection settle.
 *
 * @returns {Promise<unknown>} Resolves on the next timer turn.
 */
const flush: () => Promise<unknown> = (): Promise<unknown> =>
  new Promise((resolve) => setTimeout(resolve));

/**
 * Function refusal
 *
 * @description
 * Answers a request with a problem+json refusal.
 *
 * @param {TestRequest} call - Pending request.
 * @param {number} status - HTTP status.
 * @param {string} code - Problem code.
 */
function refusal(call: TestRequest, status: number, code: string): void {
  call.flush({ status, code, title: code }, { status, statusText: 'Refused' });
}

/**
 * Function field
 *
 * @description
 * Finds an element rendered in the dialog overlay.
 *
 * @param {string} selector - CSS selector.
 *
 * @returns {HTMLElement | null} Element, or `null` while absent.
 */
function overlay(selector: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`.cdk-overlay-container ${selector}`);
}

/**
 * Function type
 *
 * @description
 * Enters a value into a dialog control as the administrator would.
 *
 * @param {string} id - Control id.
 * @param {string} value - Value to enter.
 */
function type(id: string, value: string): void {
  const control: HTMLInputElement | null = overlay(`#${id}`) as HTMLInputElement | null;
  if (!control) throw new Error(id);
  control.value = value;
  control.dispatchEvent(new Event('input'));
}

/**
 * Function submitDialog
 *
 * @description
 * Submits the form of the open dialog.
 */
function submitDialog(): void {
  overlay('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
}

/**
 * Function labelOf
 *
 * @description
 * Visible text of a button without its key cap, which is hidden from assistive technologies.
 *
 * @param {HTMLButtonElement} button - Button read.
 *
 * @returns {string} Label.
 */
function labelOf(button: HTMLButtonElement): string {
  const copy: HTMLElement = button.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('kbd').forEach((cap: Element): void => cap.remove());
  return copy.textContent?.trim() ?? '';
}

/**
 * Function click
 *
 * @description
 * Clicks a button by its label inside a root.
 *
 * @param {ParentNode} root - Element or document to search.
 * @param {string} text - Label of the button.
 */
function click(root: ParentNode, text: string): void {
  const target: HTMLButtonElement | undefined = [
    ...root.querySelectorAll<HTMLButtonElement>('button'),
  ].find((candidate) => labelOf(candidate) === text);
  if (!target) throw new Error(text);
  target.click();
}

/**
 * Function toastMessages
 *
 * @description
 * Messages currently queued in the administration toaster.
 *
 * @returns {string[]} Toast messages.
 */
function toastMessages(): string[] {
  return TestBed.inject<ToastService>(ToastService)
    .toasts()
    .map((toast) => toast.message);
}

/**
 * Function expectEscapeInCancel
 *
 * @description
 * Checks that the footer bar of the open dialog says Escape once, inside its « Annuler » button: a key
 * cap for the eye only, away from a touch screen, beside the shortcut the button declares.
 *
 * @returns {void}
 */
function expectEscapeInCancel(): void {
  const footer: HTMLElement | null = overlay(
    '[role="dialog"] [data-slot="dialog-footer"][data-variant="bar"]',
  );
  const caps: HTMLElement[] = [...(footer?.querySelectorAll<HTMLElement>('kbd') ?? [])];
  expect(caps.map((cap) => cap.textContent?.trim())).toEqual(['Échap']);
  expect(caps[0]?.getAttribute('aria-hidden')).toBe('true');
  expect(caps[0]?.classList).toContain('pointer-coarse:hidden');
  const cancel: HTMLButtonElement | null | undefined = caps[0]?.closest('button');
  expect(cancel && labelOf(cancel)).toBe('Annuler');
  expect(cancel?.getAttribute('aria-keyshortcuts')).toBe('Escape');
}

/**
 * Function setup
 *
 * @description
 * Renders the page over the HTTP testing backend and answers its status read.
 *
 * @param {boolean} enabled - Status answered by the service.
 *
 * @returns {Promise<{ fixture: ComponentFixture<SecurityPageComponent>; backend: HttpTestingController }>} Page and backend.
 */
async function setup(enabled: boolean): Promise<{
  fixture: ComponentFixture<SecurityPageComponent>;
  backend: HttpTestingController;
}> {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
  });
  const backend: HttpTestingController =
    TestBed.inject<HttpTestingController>(HttpTestingController);
  const fixture: ComponentFixture<SecurityPageComponent> =
    TestBed.createComponent(SecurityPageComponent);
  await fixture.whenStable();
  backend.expectOne('/api/auth/totp').flush({ enabled });
  await flush();
  await fixture.whenStable();
  return { fixture, backend };
}

/**
 * Function settingRows
 *
 * @description
 * Item rows of the « Connexion » section, each as its title and its line of status.
 *
 * @param {ParentNode} root - Page element.
 *
 * @returns {(readonly [string, string])[]} Title and status of each row.
 */
function settingRows(root: ParentNode): (readonly [string, string])[] {
  return [...root.querySelectorAll('section [data-slot="item"]')].map(
    (row) =>
      [
        row.querySelector('h3')?.textContent?.trim() ?? '',
        row.querySelector('h3 + *')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      ] as const,
  );
}

/**
 * Constant OFF_ROWS
 *
 * @description
 * Rows of the « Connexion » section while the second factor is off.
 */
const OFF_ROWS: readonly (readonly [string, string])[] = [
  ['Double authentification', 'Désactivée'],
  [
    'Appareils approuvés',
    'Avec la double authentification, un appareil peut être approuvé pour se connecter sans code pendant 30 jours.',
  ],
];

/**
 * Function settle
 *
 * @description
 * Lets an answer reach the page and its dialog.
 *
 * @param {ComponentFixture<SecurityPageComponent>} fixture - Page fixture.
 *
 * @returns {Promise<void>} Resolves once rendered.
 */
async function settle(fixture: ComponentFixture<SecurityPageComponent>): Promise<void> {
  await flush();
  await fixture.whenStable();
  await flush();
}

describe('SecurityPageComponent', () => {
  let clipboard: { writeText: Mock<(text: string) => Promise<void>> };

  beforeEach(() => {
    TestBed.overrideComponent(SecurityPageComponent, {
      remove: { imports: [ConnectedApplicationsSectionComponent] },
      add: { imports: [ConnectedApplicationsSectionStubComponent] },
    });
    clipboard = { writeText: vi.fn(() => Promise.resolve()) };
    Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true });
  });

  afterEach(() => {
    TestBed.inject<DialogService>(DialogService).closeAll();
    TestBed.inject<HttpTestingController>(HttpTestingController).verify();
  });

  it('shows a disabled second factor as a plain item row with its action', async () => {
    const { fixture }: Awaited<ReturnType<typeof setup>> = await setup(false);
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    // One header with the title alone; the page draws no bar of its own.
    expect(root.querySelector('ui-page-header h1')?.textContent?.trim()).toBe('Sécurité');
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(root.querySelector('[data-slot="page-header-meta"]')).toBeNull();

    // Off: a neutral dot and a word beside the title, the action at the end; one sentence for the
    // devices, no frame.
    expect(settingRows(root)).toEqual(OFF_ROWS);
    const badge: HTMLElement | null = root.querySelector('[data-slot="badge"]');
    expect(badge?.textContent?.trim()).toBe('Désactivée');
    expect(badge?.getAttribute('data-appearance')).toBe('ghost');
    expect(badge?.classList).not.toContain('before:bg-success-ink');
    expect(root.querySelector('[data-slot="empty"]')).toBeNull();
    const buttons: HTMLButtonElement[] = [
      ...root.querySelectorAll<HTMLButtonElement>('section button'),
    ];
    expect(buttons.map((button) => button.textContent?.trim())).toEqual(['Activer']);
    expect(buttons[0]?.closest('[data-slot="item"]')?.lastElementChild).toBe(
      buttons[0]?.closest('[data-slot="item-actions"]'),
    );
    expect(buttons[0]?.getAttribute('aria-describedby')).toBe(root.querySelector('h3')?.id);

    // The section names the rows it holds and says what the code is, in the settings layout.
    const section: HTMLElement | null = root.querySelector('section');
    expect(section?.getAttribute('aria-labelledby')).toBe(section?.querySelector('h2')?.id);
    expect(section?.querySelector('h2')?.textContent?.trim()).toBe('Connexion');
    expect(section?.getAttribute('data-slot')).toBe('settings-section');
    expect(section?.parentElement?.getAttribute('data-slot')).toBe('settings');
    expect(section?.className).toContain('@4xl/settings:grid-cols-[18rem_minmax(0,1fr)]');
    // Factual compatibility note: the server issues standard SHA1, 6-digit, 30 s codes.
    expect(section?.querySelector('header')?.textContent).toContain(
      'Compatible avec Google Authenticator, Microsoft Authenticator, 1Password, Bitwarden et toute application TOTP.',
    );
  });

  it('names both rows and holds the place of the action while the status loads', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const backend: HttpTestingController =
      TestBed.inject<HttpTestingController>(HttpTestingController);
    const fixture: ComponentFixture<SecurityPageComponent> =
      TestBed.createComponent(SecurityPageComponent);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    expect([...root.querySelectorAll('h3')].map((h) => h.textContent?.trim())).toEqual([
      'Double authentification',
      'Appareils approuvés',
    ]);
    // One spoken status; the placeholders of the two lines and of the button stay silent.
    expect(root.querySelectorAll('[role="status"]')).toHaveLength(1);
    expect(
      root.querySelectorAll('section [data-slot="skeleton"][aria-hidden="true"]'),
    ).toHaveLength(3);
    expect(root.querySelector('section button')).toBeNull();
    backend.expectOne('/api/auth/totp').flush({ enabled: false });
    await settle(fixture);
    expect(root.querySelector('[role="status"]')).toBeNull();
    expect(root.querySelector('[data-slot="skeleton"]')).toBeNull();
  });

  it('enables the second factor: password, QR code and key, then the code', async () => {
    const { fixture, backend }: Awaited<ReturnType<typeof setup>> = await setup(false);
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    const action: HTMLButtonElement | null = root.querySelector('section button');
    action?.focus();
    click(root, 'Activer');
    await settle(fixture);
    expect(overlay('[role="dialog"]')?.getAttribute('aria-label')).toBe(
      'Activer la double authentification',
    );
    // The QR code sits beside the key: the medium catalogue width.
    expect(overlay('[role="dialog"]')?.classList).toContain('max-w-lg');
    expectEscapeInCancel();
    expect(
      overlay('[role="dialog"] > [data-slot="dialog-header"]')?.getAttribute('data-variant'),
    ).toBe('bar');

    // A wrong password stays on its field and keeps the session.
    type('two-factor-setup-password', 'wrong-password');
    submitDialog();
    await settle(fixture);
    const wrong: TestRequest = backend.expectOne('/api/auth/totp/setup');
    expect(wrong.request.body).toEqual({ password: 'wrong-password' });
    refusal(wrong, 422, 'identity.password-mismatch');
    await settle(fixture);
    expect(overlay('#two-factor-setup-password-error')?.textContent?.trim()).toBe(
      'Mot de passe incorrect.',
    );
    // The field's error marks its input, so the danger border shows.
    expect(overlay('#two-factor-setup-password')?.getAttribute('aria-invalid')).toBe('true');
    expect(toastMessages()).toEqual([]);

    type('two-factor-setup-password', 'a-strong-password');
    await settle(fixture);
    expect(overlay('#two-factor-setup-password-error')).toBeNull();
    expect(overlay('#two-factor-setup-password')?.hasAttribute('aria-invalid')).toBe(false);
    submitDialog();
    await settle(fixture);
    backend.expectOne('/api/auth/totp/setup').flush({ secret: SECRET, provisioningUri: URI });
    await settle(fixture);

    // The password field is gone: digits typed at once go to the code.
    expect(document.activeElement?.id).toBe('two-factor-enable-totp');
    const qr: HTMLElement | null = overlay('svg[role="img"]');
    expect(qr?.getAttribute('aria-label')).toBe(
      'QR code de la clé, à scanner avec l’application d’authentification',
    );
    expect(qr?.querySelector('path')?.getAttribute('d')).toMatch(/^M\d+ \d+h\d+v1h-\d+z/);
    expect(qr?.getAttribute('viewBox')).toMatch(/^-4 -4 \d+ \d+$/);
    expect(overlay('code')?.textContent?.trim()).toBe('JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP');
    expectEscapeInCancel();

    // A 28 px icon button with the pill shape of every button (D43).
    expect(overlay('button[aria-label="Copier la clé"]')?.classList).toContain('size-7');
    expect(overlay('button[aria-label="Copier la clé"]')?.classList).toContain('rounded-full');
    overlay('button[aria-label="Copier la clé"]')?.click();
    await settle(fixture);
    expect(clipboard.writeText).toHaveBeenCalledWith(SECRET);
    expect(toastMessages()).toContain('Clé copiée.');

    // A wrong code stays on the code field.
    type('two-factor-enable-totp', '000000');
    await settle(fixture);
    const badCode: TestRequest = backend.expectOne('/api/auth/totp/enable');
    expect(badCode.request.body).toEqual({ totp: '000000' });
    refusal(badCode, 422, 'identity.totp-invalid');
    await settle(fixture);
    expect(overlay('#two-factor-enable-totp-error')?.textContent?.trim()).toBe(
      'Code incorrect. Réessayez.',
    );

    type('two-factor-enable-totp', '123456');
    await settle(fixture);
    backend.expectOne('/api/auth/totp/enable').flush({ enabled: true });
    await settle(fixture);
    expect(overlay('[role="dialog"]')).toBeNull();
    expect(toastMessages()).toContain('Double authentification activée.');
    expect(root.querySelector('[data-slot="badge"]')?.textContent?.trim()).toBe('Activée');
    expect(document.body.textContent).not.toContain('JBSW');
    // The same button now disables: the focus comes back to it instead of falling to the page.
    expect(root.querySelector('section button')).toBe(action);
    expect(action?.textContent?.trim()).toBe('Désactiver');
    expect(document.activeElement).toBe(action);
  });

  it('forgets the pending secret when the dialog closes', async () => {
    const { fixture, backend }: Awaited<ReturnType<typeof setup>> = await setup(false);
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    click(root, 'Activer');
    await settle(fixture);
    type('two-factor-setup-password', 'a-strong-password');
    submitDialog();
    await settle(fixture);
    backend.expectOne('/api/auth/totp/setup').flush({ secret: SECRET, provisioningUri: URI });
    await settle(fixture);
    expect(overlay('code')).not.toBeNull();
    click(document, 'Annuler');
    await settle(fixture);
    expect(overlay('[role="dialog"]')).toBeNull();

    click(root, 'Activer');
    await settle(fixture);
    expect(overlay('code')).toBeNull();
    expect(overlay('#two-factor-setup-password')).not.toBeNull();
  });

  it('cancels on Escape, as its footer bar says', async () => {
    const { fixture }: Awaited<ReturnType<typeof setup>> = await setup(false);
    click(fixture.nativeElement as HTMLElement, 'Activer');
    await settle(fixture);
    (document.activeElement ?? document.body).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }),
    );
    await settle(fixture);
    expect(overlay('[role="dialog"]')).toBeNull();
  });

  it('discards a setup answer that arrives after the dialog closed', async () => {
    const { fixture, backend }: Awaited<ReturnType<typeof setup>> = await setup(false);
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    click(root, 'Activer');
    await settle(fixture);
    type('two-factor-setup-password', 'a-strong-password');
    submitDialog();
    await settle(fixture);
    const late: TestRequest = backend.expectOne('/api/auth/totp/setup');
    click(document, 'Annuler');
    await settle(fixture);
    late.flush({ secret: SECRET, provisioningUri: URI });
    await settle(fixture);
    expect(document.body.textContent).not.toContain('JBSW');
  });

  it('reports other failures in a toast and closes the dialog after a state conflict', async () => {
    const { fixture, backend }: Awaited<ReturnType<typeof setup>> = await setup(false);
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    click(root, 'Activer');
    await settle(fixture);
    type('two-factor-setup-password', 'a-strong-password');
    submitDialog();
    await settle(fixture);
    backend
      .expectOne('/api/auth/totp/setup')
      .flush(null, { status: 503, statusText: 'Service Unavailable' });
    await settle(fixture);
    expect(toastMessages()).toContain('Le service ne répond pas. Réessayez dans un moment.');
    expect(overlay('#two-factor-setup-password-error')).toBeNull();

    type('two-factor-setup-password', 'another-password');
    submitDialog();
    await settle(fixture);
    refusal(backend.expectOne('/api/auth/totp/setup'), 409, 'identity.totp-state');
    await settle(fixture);
    backend.expectOne('/api/auth/totp').flush({ enabled: true });
    await settle(fixture);
    expect(overlay('[role="dialog"]')).toBeNull();
    expect(toastMessages()).toContain(
      'La double authentification a changé d’état entre-temps. Son état a été rechargé.',
    );
    expect(root.querySelector('[data-slot="badge"]')?.textContent?.trim()).toBe('Activée');
  });

  it('disables the second factor with the password and a code, in a danger dialog', async () => {
    const { fixture, backend }: Awaited<ReturnType<typeof setup>> = await setup(true);
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    const badge: HTMLElement | null = root.querySelector('[data-slot="badge"]');
    expect(badge?.textContent?.trim()).toBe('Activée');
    expect(badge?.classList).toContain('before:bg-success-ink');
    // The status is a word after its dot, without a frame.
    expect(badge?.getAttribute('data-appearance')).toBe('ghost');
    // Disabling is a neutral button on the page; the dialog's confirmation is the filled danger one.
    const action: HTMLButtonElement | null = root.querySelector('section button');
    expect(action?.textContent?.trim()).toBe('Désactiver');
    expect(action?.className).not.toContain('danger');
    // The devices row says what disabling costs: every trusted device is forgotten.
    expect(settingRows(root)).toEqual([
      ['Double authentification', 'Activée'],
      [
        'Appareils approuvés',
        'Un appareil approuvé se connecte sans code pendant 30 jours. Désactiver la double authentification oublie tous les appareils approuvés.',
      ],
    ]);
    click(root, 'Désactiver');
    await settle(fixture);
    expect(overlay('[role="dialog"]')?.getAttribute('aria-label')).toBe(
      'Désactiver la double authentification',
    );
    // Two fields: the small catalogue width.
    expect(overlay('[role="dialog"]')?.classList).toContain('max-w-[420px]');
    const confirm: HTMLButtonElement | undefined = [
      ...document.querySelectorAll<HTMLButtonElement>('.cdk-overlay-container button'),
    ].find((candidate) => candidate.textContent?.trim() === 'Désactiver');
    expect(confirm?.className).toContain('bg-danger');
    expectEscapeInCancel();
    expect(
      overlay('[role="dialog"] > [data-slot="dialog-header"]')?.getAttribute('data-variant'),
    ).toBe('bar');
    expect(
      [
        ...document.querySelectorAll<HTMLButtonElement>(
          '[role="dialog"] [data-variant="bar"] button',
        ),
      ].map(labelOf),
    ).toEqual(['Annuler', 'Désactiver']);

    // Nothing is sent before both factors are valid.
    submitDialog();
    await settle(fixture);
    backend.expectNone('/api/auth/totp/disable');
    expect(overlay('#two-factor-disable-password-error')?.textContent?.trim()).toBe(
      'Saisissez votre mot de passe.',
    );
    expect(overlay('#two-factor-disable-password')?.getAttribute('aria-invalid')).toBe('true');

    type('two-factor-disable-password', 'a-strong-password');
    type('two-factor-disable-totp', '000000');
    submitDialog();
    await settle(fixture);
    const wrong: TestRequest = backend.expectOne('/api/auth/totp/disable');
    expect(wrong.request.body).toEqual({ password: 'a-strong-password', totp: '000000' });
    refusal(wrong, 422, 'identity.totp-invalid');
    await settle(fixture);
    expect(overlay('#two-factor-disable-totp-error')?.textContent?.trim()).toBe(
      'Code incorrect. Réessayez.',
    );
    expect(overlay('#two-factor-disable-password-error')).toBeNull();

    type('two-factor-disable-totp', '123456');
    submitDialog();
    await settle(fixture);
    refusal(backend.expectOne('/api/auth/totp/disable'), 422, 'identity.password-mismatch');
    await settle(fixture);
    expect(overlay('#two-factor-disable-password-error')?.textContent?.trim()).toBe(
      'Mot de passe incorrect.',
    );

    type('two-factor-disable-password', 'the-right-password');
    submitDialog();
    await settle(fixture);
    backend.expectOne('/api/auth/totp/disable').flush({ enabled: false });
    await settle(fixture);
    expect(overlay('[role="dialog"]')).toBeNull();
    expect(toastMessages()).toContain('Double authentification désactivée.');
    expect(settingRows(root)).toEqual(OFF_ROWS);
    expect(action?.textContent?.trim()).toBe('Activer');
  });

  it('ends with the connected applications section', async () => {
    const { fixture }: Awaited<ReturnType<typeof setup>> = await setup(false);
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    expect(
      root.querySelector('section:last-of-type + identity-connected-applications-section'),
    ).not.toBeNull();
  });

  it('offers a retry when the status cannot be read', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const backend: HttpTestingController =
      TestBed.inject<HttpTestingController>(HttpTestingController);
    const fixture: ComponentFixture<SecurityPageComponent> =
      TestBed.createComponent(SecurityPageComponent);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('[role="status"]')?.textContent).toContain('Chargement…');
    backend.expectOne('/api/auth/totp').flush(null, { status: 503, statusText: 'Unavailable' });
    await settle(fixture);
    expect(root.querySelector('[data-slot="alert"]')?.textContent).toContain(
      'Le service ne répond pas.',
    );
    // An unknown status leaves the alert alone beside the section title, without empty rows.
    expect(root.querySelector('section [data-slot="alert"]')).not.toBeNull();
    expect(root.querySelector('h3')).toBeNull();
    click(root, 'Réessayer');
    await settle(fixture);
    backend.expectOne('/api/auth/totp').flush({ enabled: false });
    await settle(fixture);
    expect(root.querySelector('[data-slot="alert"]')).toBeNull();
    expect(settingRows(root)).toEqual(OFF_ROWS);
  });

  it('reports a clipboard failure', async () => {
    clipboard.writeText.mockRejectedValue(new Error('denied'));
    const { fixture, backend }: Awaited<ReturnType<typeof setup>> = await setup(false);
    click(fixture.nativeElement as HTMLElement, 'Activer');
    await settle(fixture);
    type('two-factor-setup-password', 'a-strong-password');
    submitDialog();
    await settle(fixture);
    backend.expectOne('/api/auth/totp/setup').flush({ secret: SECRET, provisioningUri: URI });
    await settle(fixture);
    overlay('button[aria-label="Copier la clé"]')?.click();
    await settle(fixture);
    expect(toastMessages()).toContain('Copie impossible. Sélectionnez la clé pour la copier.');
  });
});

describe('IDENTITY_SECURITY_ROUTES', () => {
  it('loads its owner security page lazily with its title', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'admin/security', children: IDENTITY_SECURITY_ROUTES }]),
      ],
    });
    const harness: RouterTestingHarness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin/security');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe('Sécurité');
    expect(document.title).toBe('Sécurité — Administration');
    TestBed.inject<HttpTestingController>(HttpTestingController)
      .expectOne('/api/auth/totp')
      .flush({ enabled: false });
  });
});

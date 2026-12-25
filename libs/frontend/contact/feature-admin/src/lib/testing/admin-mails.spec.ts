import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { AdminMailTemplate, MailSample } from '@vfortin/contact-web-data-access';
import { ConfirmDialogService, ToastService } from '@vfortin/ui';
import type { Mock } from 'vitest';
import { ADMIN_MAIL_ROUTES } from '@internal/contact-web-feature-admin/lib/admin-mail.routes';
import {
  ACKNOWLEDGEMENT,
  ADDED_REPLY,
  DELIVERY,
  NOTIFICATION,
  SHIPPED_REPLY,
  rendered,
} from '@internal/contact-web-feature-admin/lib/testing/mails';

/**
 * Constant API
 *
 * @description
 * Mail administration of the contact service.
 */
const API: string = '/api/contact/admin/mail';

/**
 * Constant TEMPLATES
 *
 * @description
 * One mail of every sort: both automatic ones, a shipped reply that was changed and an added one.
 */
const TEMPLATES: readonly AdminMailTemplate[] = [
  NOTIFICATION,
  ACKNOWLEDGEMENT,
  SHIPPED_REPLY,
  ADDED_REPLY,
];

/**
 * Interface Opened
 * @interface Opened
 *
 * @description
 * Harness of an opened address, with the answer to its confirmations.
 */
interface Opened {
  readonly backend: HttpTestingController;
  readonly confirm: Mock<ConfirmDialogService['confirm']>;
  readonly root: () => HTMLElement;
  readonly settle: (delay?: number) => Promise<void>;
}

/**
 * Function wait
 *
 * @description
 * Lets the timers of this delay run.
 *
 * @param {number} [delay] - Milliseconds.
 *
 * @returns {Promise<unknown>} Completion after the delay.
 */
const wait = (delay: number = 0): Promise<unknown> =>
  new Promise((resolve: (value: unknown) => void): ReturnType<typeof setTimeout> =>
    setTimeout(resolve, delay),
  );

/**
 * Function answer
 *
 * @description
 * Answers a reading of the settings and of the templates.
 *
 * @param {HttpTestingController} backend - Requests.
 * @param {readonly AdminMailTemplate[]} [member] - Templates of the service.
 */
function answer(
  backend: HttpTestingController,
  member: readonly AdminMailTemplate[] = TEMPLATES,
): void {
  backend.expectOne({ method: 'GET', url: `${API}/settings` }).flush(DELIVERY);
  backend.expectOne({ method: 'GET', url: `${API}/templates` }).flush({ member });
}

/**
 * Function open
 *
 * @description
 * Mounts the routes as the shell does (`/admin/mails`) and opens an address, whose reading stays unanswered.
 *
 * @param {string} path - Address after `/admin/mails`.
 *
 * @returns {Promise<Opened>} Harness.
 */
async function open(path: string): Promise<Opened> {
  const confirm: Mock<ConfirmDialogService['confirm']> = vi
    .fn<ConfirmDialogService['confirm']>()
    .mockResolvedValue(true);
  TestBed.configureTestingModule({
    providers: [
      { provide: LOCALE_ID, useValue: 'fr' },
      { provide: ConfirmDialogService, useValue: { confirm } },
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter(
        [{ path: 'admin/mails', children: ADMIN_MAIL_ROUTES }],
        withComponentInputBinding(),
      ),
    ],
  });
  const backend: HttpTestingController =
    TestBed.inject<HttpTestingController>(HttpTestingController);
  const harness: RouterTestingHarness = await RouterTestingHarness.create();
  await harness.navigateByUrl(`/admin/mails${path}`);
  await wait();
  return {
    backend,
    confirm,
    root: (): HTMLElement => harness.routeNativeElement as HTMLElement,
    settle: async (delay: number = 0): Promise<void> => {
      await wait(delay);
      await harness.fixture.whenStable();
    },
  };
}

/**
 * Function list
 *
 * @description
 * Opens the page of the mails and answers its reading.
 *
 * @param {readonly AdminMailTemplate[]} [member] - Templates of the service.
 *
 * @returns {Promise<Opened>} Harness.
 */
async function list(member: readonly AdminMailTemplate[] = TEMPLATES): Promise<Opened> {
  const opened: Opened = await open('');
  answer(opened.backend, member);
  await opened.settle();
  return opened;
}

/**
 * Function edit
 *
 * @description
 * Opens the page of a template, answers its reading and its first preview.
 *
 * @param {AdminMailTemplate} template - Template of the address.
 *
 * @returns {Promise<Opened>} Harness.
 */
async function edit(template: AdminMailTemplate): Promise<Opened> {
  const opened: Opened = await open(`/templates/${template.id}`);
  answer(opened.backend);
  await opened.settle();
  await preview(opened, 'Premier aperçu');
  return opened;
}

/**
 * Function preview
 *
 * @description
 * Answers the running preview.
 *
 * @param {Opened} opened - Harness.
 * @param {string} message - Text of the rendered mail.
 *
 * @returns {Promise<MailSample>} Text that was sent to be rendered.
 */
async function preview(opened: Opened, message: string): Promise<MailSample> {
  await opened.settle();
  const request: TestRequest = opened.backend.expectOne({ method: 'POST', url: `${API}/preview` });
  request.flush(rendered('Objet rendu', message));
  await opened.settle();
  return request.request.body as MailSample;
}

/**
 * Function text
 *
 * @description
 * Text of the first match, on one line.
 *
 * @param {Element} root - Element searched.
 * @param {string} selector - Part to read.
 *
 * @returns {string | undefined} Text, `undefined` without a match.
 */
const text = (root: Element, selector: string): string | undefined =>
  root.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();

/**
 * Function shown
 *
 * @description
 * Plain text of the mail in the preview.
 *
 * @param {Opened} opened - Harness.
 *
 * @returns {string | undefined} Text, `undefined` while there is none.
 */
const shown = (opened: Opened): string | undefined =>
  [...opened.root().querySelectorAll('iframe')].at(-1)?.srcdoc.match(/<p>(.*?)<\/p>/)?.[1];

/**
 * Function type
 *
 * @description
 * Types a value in a field of the form and leaves it.
 *
 * @param {Opened} opened - Harness.
 * @param {string} id - Identifier without its prefix.
 * @param {string} value - Text.
 *
 * @returns {Promise<void>} Completion of the rendering.
 */
async function type(opened: Opened, id: string, value: string): Promise<void> {
  const field: HTMLInputElement | HTMLTextAreaElement | null = opened
    .root()
    .querySelector(`#mail-template-${id}`);
  if (!field) throw new Error(`${id} missing`);
  field.focus();
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.blur();
  await opened.settle();
}

/**
 * Function press
 *
 * @description
 * Clicks the button of the page that starts with these words, which takes the focus as in a browser.
 *
 * @param {Opened} opened - Harness.
 * @param {string} label - First words.
 *
 * @returns {Promise<void>} Completion of the rendering.
 */
async function press(opened: Opened, label: string): Promise<void> {
  const button: HTMLButtonElement | undefined = [
    ...opened.root().querySelectorAll<HTMLButtonElement>('button'),
  ].find((candidate: HTMLButtonElement): boolean =>
    (candidate.textContent ?? '').replace(/\s+/g, ' ').trim().startsWith(label),
  );
  if (!button) throw new Error(`« ${label} » missing`);
  button.focus();
  button.click();
  await opened.settle();
}

/**
 * Function toasts
 *
 * @description
 * Queued toasts on one line each: their type, their message, then their description.
 *
 * @returns {readonly string[]} Toasts, oldest first.
 */
const toasts = (): readonly string[] =>
  TestBed.inject<ToastService>(ToastService)
    .toasts()
    .map(({ type: kind, message, description }): string =>
      [kind, message, description].filter(Boolean).join(' | ').replace(/\s+/g, ' '),
    );

/**
 * Function shortcut
 *
 * @description
 * Presses Ctrl+S in the page.
 *
 * @param {Opened} opened - Harness.
 *
 * @returns {Promise<KeyboardEvent>} Event, once handled.
 */
async function shortcut(opened: Opened): Promise<KeyboardEvent> {
  const event: KeyboardEvent = new KeyboardEvent('keydown', {
    key: 's',
    ctrlKey: true,
    bubbles: true,
    cancelable: true,
  });
  window.dispatchEvent(event);
  await opened.settle();
  return event;
}

describe('ADMIN_MAIL_ROUTES', (): void => {
  afterEach((): void => {
    TestBed.inject<HttpTestingController>(HttpTestingController).verify();
  });

  describe('the mails', (): void => {
    it('shows how they leave, and says where that is set', async (): Promise<void> => {
      const { root }: Opened = await list();
      const page: HTMLElement = root();
      const delivery: Element | null = page.querySelector('[aria-labelledby="mails-delivery"]');
      expect(
        [...(delivery?.querySelectorAll('dl > div') ?? [])].map((pair: Element): string[] =>
          [...pair.children].map((part: Element): string => part.textContent?.trim() ?? ''),
        ),
      ).toEqual([
        ['Service d’envoi', 'SMTP'],
        ['Expéditeur', 'Portfolio <bonjour@exemple.test>'],
        ['Adresse de réponse', 'reponses@exemple.test'],
        ['Destinataire des notifications', 'boite@exemple.test'],
      ]);
      expect(delivery?.textContent).toContain('CONTACT_MAIL_TRANSPORT');
      expect(delivery?.querySelector('a')?.href).toContain('docs/operations/deployment.md#mail');
      expect(delivery?.querySelector('input, button')).toBeNull();
    });

    it('opens every mail from its row, with its state', async (): Promise<void> => {
      const { root }: Opened = await list([
        ...TEMPLATES.slice(0, 1),
        { ...ACKNOWLEDGEMENT, enabled: true },
        ...TEMPLATES.slice(2),
      ]);
      const rows = (title: string): (string | undefined | null)[][] =>
        [...root().querySelectorAll(`ul[aria-labelledby="${title}"] a`)].map(
          (row: Element): (string | undefined | null)[] => [
            row.getAttribute('href'),
            text(row, '[data-slot="badge"]'),
          ],
        );
      expect(rows('mails-automatic')).toEqual([
        ['/admin/mails/templates/notification', 'Toujours envoyée'],
        ['/admin/mails/templates/acknowledgement', 'Activé'],
      ]);
      expect(rows('mails-replies')).toEqual([
        ['/admin/mails/templates/shipped', undefined],
        ['/admin/mails/templates/added', 'Non proposé'],
      ]);
      expect(text(root(), 'ul[aria-labelledby="mails-replies"] a')).toContain(
        'Re: [objet] · Je ne peux pas donner suite.',
      );
    });

    it('says that there is no reply template, and creates one', async (): Promise<void> => {
      const { root }: Opened = await list([NOTIFICATION, ACKNOWLEDGEMENT]);
      expect(text(root(), 'ul[aria-labelledby="mails-automatic"] li:last-child')).toContain(
        'Désactivé',
      );
      expect(text(root(), '[data-slot="no-reply-template"]')).toContain('Aucun modèle de réponse');
      expect(root().querySelector('[href="/admin/mails/templates/new"]')?.textContent).toContain(
        'Nouveau modèle',
      );
    });

    it('says that they cannot be read, and tries again', async (): Promise<void> => {
      const opened: Opened = await open('');
      opened.backend.expectOne(`${API}/settings`).flush(DELIVERY);
      opened.backend
        .expectOne(`${API}/templates`)
        .flush({ code: 'internal' }, { status: 500, statusText: 'Server Error' });
      await opened.settle();
      expect(opened.root().textContent).toContain('Impossible de charger les mails');
      await press(opened, 'Réessayer');
      opened.backend.expectOne(`${API}/settings`).flush(DELIVERY);
      opened.backend.expectOne(`${API}/templates`).error(new ProgressEvent('error'));
      await opened.settle();
      // The button pressed left with its alert: the focus is on that of the new one, then in the page.
      expect(document.activeElement?.textContent?.trim()).toBe('Réessayer');
      await press(opened, 'Réessayer');
      answer(opened.backend);
      await opened.settle();
      expect(opened.root().querySelectorAll('contact-mail-row')).toHaveLength(4);
      expect(document.activeElement).toBe(opened.root().querySelector('section a'));
    });
  });

  describe('a template', (): void => {
    it('names the page and the document after the mail, not after the word of the service', async (): Promise<void> => {
      const { root }: Opened = await edit(ACKNOWLEDGEMENT);
      expect(text(root(), 'h1')).toBe('Accusé de réception');
      expect(text(root(), '[data-slot="page-header-meta"]')).toBe('Texte d’origine');
      expect(TestBed.inject<Title>(Title).getTitle()).toBe(
        'Accusé de réception — Mails — Administration',
      );
      // Nothing to bring back, nothing to delete.
      expect(root().querySelector('[data-slot="page-header-actions"]')).toBeNull();
    });

    it('saves on Ctrl+S with the version it read, then goes on from the answer', async (): Promise<void> => {
      const opened: Opened = await edit(SHIPPED_REPLY);
      expect((await shortcut(opened)).defaultPrevented).toBe(true);
      await type(opened, 'name', ' Refuser ');
      await shortcut(opened);
      const save: TestRequest = opened.backend.expectOne({
        method: 'PUT',
        url: `${API}/templates/shipped`,
      });
      expect(save.request.headers.get('If-Match')).toBe('"3"');
      expect(save.request.body).toEqual({
        name: 'Refuser',
        enabled: true,
        subject: SHIPPED_REPLY.subject,
        body: SHIPPED_REPLY.body,
      });
      // One save at a time.
      await shortcut(opened);
      save.flush({ ...SHIPPED_REPLY, name: 'Refuser', version: 4 });
      await opened.settle();
      expect(text(opened.root(), 'h1')).toBe('Refuser');
      expect(text(opened.root(), '[data-slot="page-header-meta"]')).toBe('Version 4');
      expect(text(opened.root(), '[data-slot="save-status"]')).toBe('Enregistré');
      expect(toasts()).toEqual([]);
    });

    it('leaves the shortcut to an open dialog', async (): Promise<void> => {
      const opened: Opened = await edit(SHIPPED_REPLY);
      await type(opened, 'name', 'Refuser');
      const dialog: HTMLElement = document.createElement('div');
      dialog.setAttribute('role', 'alertdialog');
      dialog.setAttribute('aria-modal', 'true');
      document.body.append(dialog);
      await shortcut(opened);
      dialog.remove();
      opened.backend.expectNone({ method: 'PUT' });
      expect(text(opened.root(), '[data-slot="save-status"]')).toBe(
        'Modifications non enregistrées',
      );
    });

    it('says that the mail changed elsewhere, and reads it again', async (): Promise<void> => {
      const opened: Opened = await edit(SHIPPED_REPLY);
      await type(opened, 'name', 'Refuser');
      await press(opened, 'Enregistrer');
      opened.backend
        .expectOne({ method: 'PUT', url: `${API}/templates/shipped` })
        .flush({ code: 'contact.version-conflict' }, { status: 412, statusText: 'Conflict' });
      await opened.settle();
      expect(opened.root().textContent).toContain(
        'Ce mail a été modifié ailleurs depuis son ouverture.',
      );
      expect(toasts()).toEqual([]);
      await press(opened, 'Recharger');
      answer(opened.backend, [{ ...SHIPPED_REPLY, name: 'Décliner poliment', version: 4 }]);
      await opened.settle();
      expect(opened.root().textContent).not.toContain('Ce mail a été modifié ailleurs');
      expect(opened.root().querySelector<HTMLInputElement>('#mail-template-name')?.value).toBe(
        'Décliner poliment',
      );
    });

    it('keeps the text and the conflict of a mail that cannot be read again, and says why', async (): Promise<void> => {
      const opened: Opened = await edit(SHIPPED_REPLY);
      await type(opened, 'name', 'Refuser');
      await press(opened, 'Enregistrer');
      opened.backend
        .expectOne({ method: 'PUT', url: `${API}/templates/shipped` })
        .flush({ code: 'contact.version-conflict' }, { status: 412, statusText: 'Conflict' });
      await opened.settle();
      await press(opened, 'Recharger');
      opened.backend.expectOne(`${API}/settings`).flush(DELIVERY);
      opened.backend
        .expectOne(`${API}/templates`)
        .flush({ code: 'internal' }, { status: 500, statusText: 'Server Error' });
      await opened.settle();
      expect(document.activeElement?.textContent?.trim()).toBe('Recharger');
      const alert: Element | null | undefined =
        document.activeElement?.closest('[data-slot="alert"]');
      expect(alert?.textContent).toContain('Ce mail a été modifié ailleurs');
      expect(alert?.textContent).toContain('Le service ne répond pas.');
      expect(toasts()).toEqual([]);
      expect(opened.root().querySelector<HTMLInputElement>('#mail-template-name')?.value).toBe(
        'Refuser',
      );
    });

    it('keeps the text of a refused save and says why', async (): Promise<void> => {
      const opened: Opened = await edit(SHIPPED_REPLY);
      await type(opened, 'name', 'Refuser');
      await press(opened, 'Enregistrer');
      opened.backend
        .expectOne({ method: 'PUT', url: `${API}/templates/shipped` })
        .flush({ code: 'internal' }, { status: 500, statusText: 'Server Error' });
      await opened.settle();
      await press(opened, 'Enregistrer');
      opened.backend
        .expectOne({ method: 'PUT', url: `${API}/templates/shipped` })
        .flush({ code: 'contact.not-found' }, { status: 404, statusText: 'Not Found' });
      await opened.settle();
      expect(toasts()).toEqual([
        'error | Le service ne répond pas. Réessayez dans un moment.',
        'error | Ce modèle n’existe plus.',
      ]);
      expect(opened.root().querySelector<HTMLInputElement>('#mail-template-name')?.value).toBe(
        'Refuser',
      );
    });

    it('brings the shipped text back once confirmed', async (): Promise<void> => {
      const opened: Opened = await edit(SHIPPED_REPLY);
      opened.confirm.mockResolvedValueOnce(false);
      await press(opened, 'Rétablir');
      expect(opened.confirm.mock.calls[0]?.[0].description).toBe(
        'Le nom et vos textes français et anglais seront perdus.',
      );
      await press(opened, 'Rétablir');
      const removal: TestRequest = opened.backend.expectOne({
        method: 'DELETE',
        url: `${API}/templates/shipped`,
      });
      expect(removal.request.headers.get('If-Match')).toBe('"3"');
      removal.flush(null, { status: 204, statusText: 'No Content' });
      await opened.settle();
      answer(opened.backend, [
        { ...SHIPPED_REPLY, body: { fr: 'D’origine.', en: 'Shipped.' }, version: 0 },
      ]);
      await opened.settle();
      expect(
        opened.root().querySelector<HTMLTextAreaElement>('#mail-template-body-fr')?.value,
      ).toBe('D’origine.');
      expect(toasts()).toEqual(['success | Texte d’origine rétabli.']);
      // The button left with the change it takes back.
      expect(document.activeElement).toBe(opened.root().querySelector('#mail-template-form'));
      expect(opened.root().querySelector('[data-slot="page-header-actions"]')).toBeNull();
      await opened.settle(420);
      expect((await preview(opened, 'D’origine')).body).toBe('D’origine.');
    });

    it('says what each mail loses, and what went wrong', async (): Promise<void> => {
      const changed: AdminMailTemplate = { ...NOTIFICATION, version: 1 };
      const opened: Opened = await open('/templates/notification');
      answer(opened.backend, [changed, { ...ACKNOWLEDGEMENT, version: 2 }]);
      await opened.settle();
      await preview(opened, 'Premier aperçu');
      await press(opened, 'Rétablir');
      expect(opened.confirm.mock.calls[0]?.[0].description).toBe('Votre texte sera perdu.');
      opened.backend
        .expectOne({ method: 'DELETE', url: `${API}/templates/notification` })
        .flush({ code: 'internal' }, { status: 500, statusText: 'Server Error' });
      await opened.settle();
      await press(opened, 'Rétablir');
      opened.backend
        .expectOne({ method: 'DELETE', url: `${API}/templates/notification` })
        .flush(null, { status: 204, statusText: 'No Content' });
      await opened.settle();
      opened.backend.expectOne(`${API}/settings`).error(new ProgressEvent('error'));
      opened.backend.expectOne(`${API}/templates`);
      await opened.settle();
      expect(toasts()).toHaveLength(2);
      expect(toasts().every((toast: string): boolean => toast.startsWith('error'))).toBe(true);

      await TestBed.inject<Router>(Router).navigateByUrl('/admin/mails/templates/acknowledgement');
      await opened.settle();
      answer(opened.backend, [changed, { ...ACKNOWLEDGEMENT, version: 2 }]);
      await opened.settle();
      await preview(opened, 'L’accusé');
      opened.confirm.mockResolvedValueOnce(false);
      await press(opened, 'Rétablir');
      expect(opened.confirm.mock.calls.at(-1)?.[0].description).toBe(
        'Vos textes français et anglais seront perdus, et l’accusé de réception ne sera plus envoyé.',
      );
    });

    it('deletes an added template once confirmed, then shows the others', async (): Promise<void> => {
      const opened: Opened = await edit(ADDED_REPLY);
      opened.confirm.mockResolvedValueOnce(false);
      await press(opened, 'Supprimer');
      await press(opened, 'Supprimer');
      opened.backend
        .expectOne({ method: 'DELETE', url: `${API}/templates/added` })
        .flush({ code: 'contact.version-conflict' }, { status: 412, statusText: 'Conflict' });
      await opened.settle();
      expect(opened.root().textContent).toContain('Ce mail a été modifié ailleurs');
      await press(opened, 'Supprimer');
      const removal: TestRequest = opened.backend.expectOne({
        method: 'DELETE',
        url: `${API}/templates/added`,
      });
      expect(removal.request.headers.get('If-Match')).toBe('"1"');
      removal.flush(null, { status: 204, statusText: 'No Content' });
      await opened.settle();
      answer(opened.backend, TEMPLATES.slice(0, 3));
      await opened.settle();
      expect(TestBed.inject<Router>(Router).url).toBe('/admin/mails');
      expect(toasts()).toEqual(['success | « Demande de devis » supprimé.']);
      answer(opened.backend, TEMPLATES.slice(0, 3));
      await opened.settle();
    });

    it('creates a template and gives the page its address, the focus still in its field', async (): Promise<void> => {
      const opened: Opened = await open('/templates/new');
      expect(text(opened.root(), 'h1')).toBe('Nouveau modèle');
      expect(TestBed.inject<Title>(Title).getTitle()).toBe(
        'Nouveau modèle — Mails — Administration',
      );
      expect(text(opened.root(), '[data-slot="page-header-meta"]')).toBe(
        'Proposé dans les réponses dès son enregistrement.',
      );
      // The form and its preview do not wait for the settings.
      expect((await preview(opened, 'Merci pour votre message.')).kind).toBe('reply');
      answer(opened.backend);
      await opened.settle();
      await shortcut(opened);
      expect(text(opened.root(), '#mail-template-name-error')).toBe('Donnez un nom à ce modèle.');
      await type(opened, 'name', 'Demande de devis');
      await shortcut(opened);
      opened.backend
        .expectOne({ method: 'POST', url: `${API}/templates` })
        .flush({ code: 'internal' }, { status: 500, statusText: 'Server Error' });
      await opened.settle();
      expect(toasts()).toHaveLength(1);
      const field: HTMLElement | null = opened.root().querySelector('#mail-template-name');
      field?.focus();
      await shortcut(opened);
      const creation: TestRequest = opened.backend.expectOne({
        method: 'POST',
        url: `${API}/templates`,
      });
      expect(creation.request.body).toMatchObject({ name: 'Demande de devis', enabled: true });
      creation.flush(ADDED_REPLY, { status: 201, statusText: 'Created' });
      await opened.settle();
      expect(TestBed.inject<Router>(Router).url).toBe('/admin/mails/templates/added');
      expect(opened.confirm).not.toHaveBeenCalled();
      expect(toasts()[1]).toBe('success | « Demande de devis » créé.');
      // Nothing is read again: the page has only changed address.
      opened.backend.expectNone(`${API}/templates`);
      expect(document.activeElement).toBe(field);
      expect(text(opened.root(), 'h1')).toBe('Demande de devis');
      expect(TestBed.inject<Title>(Title).getTitle()).toBe(
        'Demande de devis — Mails — Administration',
      );
      // Its text is the one that the service kept.
      await opened.settle(420);
      await preview(opened, 'Voici mon tarif.');
    });

    it('says that a template does not exist, and goes back to the list', async (): Promise<void> => {
      const opened: Opened = await open('/templates/unknown');
      answer(opened.backend);
      await opened.settle();
      expect(text(opened.root(), 'h1')).toBe('Modèle de mail');
      expect(opened.root().textContent).toContain('Modèle introuvable');
      const back: HTMLAnchorElement | undefined = [
        ...opened.root().querySelectorAll<HTMLAnchorElement>('a'),
      ].find((link: HTMLAnchorElement): boolean => link.textContent?.trim() === 'Tous les mails');
      back?.click();
      await opened.settle();
      expect(TestBed.inject<Router>(Router).url).toBe('/admin/mails');
      answer(opened.backend);
      await opened.settle();
      expect(text(opened.root(), 'h1')).toBe('Mails');
    });

    it('says that the mail cannot be read, and tries again', async (): Promise<void> => {
      const opened: Opened = await open('/templates/shipped');
      expect(opened.root().querySelector('[data-slot="skeleton"]')).not.toBeNull();
      opened.backend.expectOne(`${API}/settings`).flush(DELIVERY);
      opened.backend.expectOne(`${API}/templates`).error(new ProgressEvent('error'));
      await opened.settle();
      expect(opened.root().textContent).toContain('Impossible de charger ce mail');
      await press(opened, 'Réessayer');
      opened.backend.expectOne(`${API}/settings`).flush(DELIVERY);
      opened.backend.expectOne(`${API}/templates`).error(new ProgressEvent('error'));
      await opened.settle();
      expect(document.activeElement?.textContent?.trim()).toBe('Réessayer');
      expect(toasts()).toEqual([]);
      await press(opened, 'Réessayer');
      answer(opened.backend);
      await opened.settle();
      expect(text(opened.root(), 'h1')).toBe('Décliner');
      expect(document.activeElement).toBe(opened.root().querySelector('#mail-template-form'));
      await preview(opened, 'Premier aperçu');
    });
  });

  describe('the preview', (): void => {
    it('follows the typing once it stops, and the language at once', async (): Promise<void> => {
      const opened: Opened = await edit(SHIPPED_REPLY);
      expect(shown(opened)).toBe('Premier aperçu');
      await type(opened, 'body-fr', 'Bonjour');
      await opened.settle(200);
      await type(opened, 'body-fr', 'Bonjour {{name}}');
      await opened.settle(200);
      opened.backend.expectNone(`${API}/preview`);
      await opened.settle(220);
      expect(await preview(opened, 'Bonjour Camille')).toEqual({
        kind: 'reply',
        locale: 'fr',
        subject: 'Re: {{subject}}',
        body: 'Bonjour {{name}}',
      });
      expect(shown(opened)).toBe('Bonjour Camille');
      await press(opened, 'EN');
      expect((await preview(opened, 'Hello Camille')).locale).toBe('en');
      expect(shown(opened)).toBe('Hello Camille');
      expect(text(opened.root(), 'aside [role="status"]')).toContain('En anglais');
    });

    it('asks for nothing when the text does not change', async (): Promise<void> => {
      const opened: Opened = await edit(SHIPPED_REPLY);
      await type(opened, 'name', 'Refuser');
      await opened.settle(420);
      opened.backend.expectNone(`${API}/preview`);
      expect(shown(opened)).toBe('Premier aperçu');
    });

    it('keeps the last good mail during an error, but not that of the other language', async (): Promise<void> => {
      const opened: Opened = await edit(SHIPPED_REPLY);
      await type(opened, 'body-fr', 'Bonjour {{prenom}}');
      await opened.settle(420);
      opened.backend.expectNone(`${API}/preview`);
      expect(shown(opened)).toBe('Premier aperçu');
      expect(text(opened.root(), 'aside [role="status"]')).toContain('Le texte a une erreur');
      await press(opened, 'EN');
      await preview(opened, 'Hello Camille');
      await press(opened, 'FR');
      await opened.settle();
      expect(shown(opened)).toBeUndefined();
      expect(opened.root().textContent).toContain('L’aperçu apparaît dès que');
    });

    it('says once that it is late, until a good one comes', async (): Promise<void> => {
      const opened: Opened = await edit(SHIPPED_REPLY);
      await type(opened, 'body-fr', 'Bonjour');
      await opened.settle(420);
      opened.backend.expectOne(`${API}/preview`).error(new ProgressEvent('error'));
      await opened.settle();
      const note = (): string | undefined => text(opened.root(), 'aside [role="status"]');
      expect(note()).toContain('L’aperçu n’est pas à jour.');
      expect(shown(opened)).toBe('Premier aperçu');
      await press(opened, 'Réessayer');
      expect(note()).toContain('L’aperçu n’est pas à jour.');
      await preview(opened, 'Bonjour');
      expect(note()).toBe('En français, avec un message d’exemple.');
      expect(shown(opened)).toBe('Bonjour');
    });

    it('shows the newest of two renderings, and does not take the other for it', async (): Promise<void> => {
      const opened: Opened = await edit(SHIPPED_REPLY);
      await type(opened, 'body-fr', 'Un');
      await opened.settle(420);
      opened.backend.expectOne(`${API}/preview`).error(new ProgressEvent('error'));
      await opened.settle();
      await press(opened, 'Réessayer');
      const first: TestRequest = opened.backend.expectOne(`${API}/preview`);
      await type(opened, 'body-fr', 'Deux');
      await opened.settle(420);
      const second: TestRequest = opened.backend.expectOne(`${API}/preview`);
      first.flush(rendered('Objet', 'Un'));
      await opened.settle();
      expect(shown(opened)).toBe('Premier aperçu');
      expect(text(opened.root(), 'aside [role="status"]')).toContain('n’est pas à jour');
      second.flush(rendered('Objet', 'Deux'));
      await opened.settle();
      expect(shown(opened)).toBe('Deux');
      expect(text(opened.root(), 'aside [role="status"]')).not.toContain('n’est pas à jour');
    });

    it('sends the text on screen to the owner, and says how it went', async (): Promise<void> => {
      const opened: Opened = await edit(ACKNOWLEDGEMENT);
      await press(opened, 'M’envoyer un test');
      const sent: TestRequest = opened.backend.expectOne({ method: 'POST', url: `${API}/test` });
      expect(sent.request.body).toEqual({
        kind: 'acknowledgement',
        locale: 'fr',
        subject: ACKNOWLEDGEMENT.subject.fr,
        body: ACKNOWLEDGEMENT.body.fr,
      });
      sent.flush(null, { status: 204, statusText: 'No Content' });
      await opened.settle();
      expect(toasts()).toEqual(['success | Test envoyé à boite@exemple.test.']);
      for (const [status, details, words] of [
        [429, [], 'error | Déjà cinq tests en une heure. Réessayez plus tard.'],
        [
          502,
          ['rejected'],
          'error | Le test n’a pas abouti. | Le service d’envoi l’a refusé. Vérifiez l’expéditeur, son domaine et la clé sur le serveur.',
        ],
        [
          502,
          [],
          'error | Le test n’a pas abouti. | Le service d’envoi l’a refusé ou ne répond pas. Vérifiez ses réglages sur le serveur.',
        ],
        [500, [], 'error | Le service ne répond pas. Réessayez dans un moment.'],
      ] as const) {
        await press(opened, 'M’envoyer un test');
        opened.backend
          .expectOne(`${API}/test`)
          .flush({ code: 'refused', details }, { status, statusText: 'Refused' });
        await opened.settle();
        // One toast for the tests: the last outcome.
        expect(toasts()).toEqual([words]);
      }
    });
  });

  describe('leaving a template', (): void => {
    it('asks before changes are lost, in the site and in the browser', async (): Promise<void> => {
      const opened: Opened = await edit(SHIPPED_REPLY);
      const router: Router = TestBed.inject<Router>(Router);
      const close = (): boolean =>
        !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
      expect(close()).toBe(false);
      await type(opened, 'name', 'Refuser');
      expect(close()).toBe(true);
      opened.confirm.mockResolvedValueOnce(false);
      await router.navigateByUrl('/admin/mails');
      expect(router.url).toBe('/admin/mails/templates/shipped');
      expect(opened.confirm.mock.calls[0]?.[0].title).toBe('Quitter sans enregistrer\u00a0?');
      await router.navigateByUrl('/admin/mails');
      expect(router.url).toBe('/admin/mails');
      await opened.settle();
      answer(opened.backend);
      await opened.settle();
    });

    it('waits for a running save, and lets a page without changes go', async (): Promise<void> => {
      const opened: Opened = await edit(SHIPPED_REPLY);
      const router: Router = TestBed.inject<Router>(Router);
      await type(opened, 'name', 'Refuser');
      await press(opened, 'Enregistrer');
      await router.navigateByUrl('/admin/mails');
      expect(router.url).toBe('/admin/mails/templates/shipped');
      opened.backend
        .expectOne({ method: 'PUT', url: `${API}/templates/shipped` })
        .flush({ ...SHIPPED_REPLY, name: 'Refuser', version: 4 });
      await opened.settle();
      await router.navigateByUrl('/admin/mails');
      expect(router.url).toBe('/admin/mails');
      expect(opened.confirm).not.toHaveBeenCalled();
      await opened.settle();
      answer(opened.backend);
      await opened.settle();
    });
  });
});

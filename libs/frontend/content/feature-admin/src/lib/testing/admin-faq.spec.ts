import type { Mock } from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { LOCALE_ID, type Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { AdminFaqEntry } from '@vfortin/content-web-data-access/admin';
import { type ConfirmDialogOptions, ConfirmDialogService, ToastService } from '@vfortin/ui';
import { ADMIN_FAQ_ROUTES } from '@internal/content-web-feature-admin/lib/admin-faq.routes';

/**
 * Interface AdminFaqListDto
 *
 * @description
 * List as the API answers it (the feature reads no contract; the entries have the view model's
 * fields).
 */
interface AdminFaqListDto {
  readonly version: number;
  readonly member: AdminFaqEntry[];
  readonly totalItems: number;
}

/**
 * Constant API
 *
 * @description
 * FAQ administration endpoint.
 */
const API: string = '/api/content/admin/faq';

/**
 * Constant REBUILD
 *
 * @description
 * Site rebuild notice merged into the toast of a FAQ write without a save bar (order, creation, deletion).
 */
const REBUILD: string = 'Le site sera mis à jour automatiquement après les modifications.';

/**
 * Function entry
 *
 * @description
 * Builds a FAQ entry DTO.
 *
 * @param {string} id - Identifier.
 * @param {number} position - Position.
 * @param {Partial<AdminFaqEntry>} overrides - Changed fields.
 *
 * @returns {AdminFaqEntry} Entry DTO.
 */
const entry = (
  id: string,
  position: number,
  overrides: Partial<AdminFaqEntry> = {},
): AdminFaqEntry => ({
  id,
  position,
  version: 2,
  question: { fr: `Question ${id}`, en: `Question ${id} (en)` },
  answer: { fr: `Réponse ${id}.\nSuite.`, en: `Answer ${id}.` },
  ...overrides,
});

/**
 * Function listOf
 *
 * @description
 * List DTO at the supplied list version.
 *
 * @param {number} version - List version.
 * @param {readonly AdminFaqEntry[]} member - Entries.
 *
 * @returns {AdminFaqListDto} List DTO.
 */
const listOf = (version: number, member: readonly AdminFaqEntry[]): AdminFaqListDto => ({
  version,
  member: [...member],
  totalItems: member.length,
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
 * Function toasts
 *
 * @description
 * Type and message of the queued toasts.
 *
 * @returns {[string, string][]} Toasts, oldest first.
 */
const toasts: () => [string, string][] = (): [string, string][] =>
  TestBed.inject<ToastService>(ToastService)
    .toasts()
    .map((toast): [string, string] => [toast.type, toast.message]);

/**
 * Function descriptions
 *
 * @description
 * Descriptions of the queued toasts.
 *
 * @returns {(string | undefined)[]} Descriptions, oldest first.
 */
const descriptions: () => (string | undefined)[] = (): (string | undefined)[] =>
  TestBed.inject<ToastService>(ToastService)
    .toasts()
    .map((toast): string | undefined => toast.description);

/**
 * Interface Opened
 *
 * @description
 * Harness of an opened administration URL.
 */
interface Opened {
  readonly backend: HttpTestingController;
  readonly harness: RouterTestingHarness;
  readonly root: () => HTMLElement;
  readonly settle: () => Promise<void>;
}

/**
 * Function open
 *
 * @description
 * Mounts the FAQ routes as the shell will (`/admin/faq`) and opens a URL, in the French source build.
 *
 * @param {string} url - URL to open.
 * @param {Provider[]} providers - Extra providers.
 *
 * @returns {Promise<Opened>} Harness.
 */
async function open(url: string, providers: Provider[] = []): Promise<Opened> {
  TestBed.configureTestingModule({
    providers: [
      { provide: LOCALE_ID, useValue: 'fr' },
      ...providers,
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter(
        [{ path: 'admin/faq', children: ADMIN_FAQ_ROUTES }],
        withComponentInputBinding(),
      ),
    ],
  });
  const backend: HttpTestingController =
    TestBed.inject<HttpTestingController>(HttpTestingController);
  const harness: RouterTestingHarness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url);
  await flush();
  const settle = async (): Promise<void> => {
    await flush();
    await harness.fixture.whenStable();
  };
  return {
    backend,
    harness,
    root: (): HTMLElement => harness.routeNativeElement as HTMLElement,
    settle,
  };
}

/**
 * Function list
 *
 * @description
 * Opens the FAQ list and answers its load at list version 4.
 *
 * @param {readonly AdminFaqEntry[]} member - Entries.
 * @param {Provider[]} providers - Extra providers.
 *
 * @returns {Promise<Opened>} Harness.
 */
async function list(member: readonly AdminFaqEntry[], providers: Provider[] = []): Promise<Opened> {
  const opened: Opened = await open('/admin/faq', providers);
  opened.backend.expectOne(`${API}/entries`).flush(listOf(4, member));
  await opened.settle();
  return opened;
}

/**
 * Function edit
 *
 * @description
 * Opens the editor of a question and answers its load.
 *
 * @param {AdminFaqEntry} current - Entry.
 * @param {Provider[]} providers - Extra providers.
 *
 * @returns {Promise<Opened>} Harness.
 */
async function edit(current: AdminFaqEntry, providers: Provider[] = []): Promise<Opened> {
  const opened: Opened = await open(`/admin/faq/${current.id}`, providers);
  opened.backend.expectOne(`${API}/entries/${current.id}`).flush(current);
  await opened.settle();
  return opened;
}

/**
 * Function questions
 *
 * @description
 * Questions of the listed rows, in order.
 *
 * @param {HTMLElement} root - Page.
 *
 * @returns {string[]} Questions.
 */
const questions = (root: HTMLElement): string[] =>
  [...root.querySelectorAll('[data-slot="faq-row"] a')].map(
    (link: Element): string => link.textContent?.trim() ?? '',
  );

/**
 * Function menuItem
 *
 * @description
 * Opens a row's menu and returns its item with the label.
 *
 * @param {Opened} opened - Harness.
 * @param {number} row - Row index.
 * @param {string} label - Item label.
 *
 * @returns {Promise<HTMLButtonElement>} Item.
 */
async function menuItem(opened: Opened, row: number, label: string): Promise<HTMLButtonElement> {
  const trigger: HTMLButtonElement | null | undefined = opened
    .root()
    .querySelectorAll('[data-slot="faq-row"]')
    [row]?.querySelector<HTMLButtonElement>('button[aria-label^="Actions pour"]');
  if (!trigger) throw new Error(`row ${row} menu missing`);
  if (trigger.getAttribute('aria-expanded') !== 'true') trigger.click();
  await opened.harness.fixture.whenStable();
  const found: HTMLButtonElement | undefined = [
    ...document.querySelectorAll<HTMLButtonElement>(
      '[data-slot="dropdown-menu-content"] [data-slot="dropdown-menu-item"]',
    ),
  ].find((item: HTMLElement): boolean => item.textContent?.trim() === label);
  if (!found) throw new Error(`${label} missing`);
  return found;
}

/**
 * Function button
 *
 * @description
 * Page button by visible label.
 *
 * @param {HTMLElement} root - Page.
 * @param {string} label - Label.
 *
 * @returns {HTMLButtonElement} Button.
 */
const button = (root: HTMLElement, label: string): HTMLButtonElement => {
  const found: HTMLButtonElement | undefined = [...root.querySelectorAll('button')].find(
    (b: HTMLButtonElement): boolean => b.textContent?.trim() === label,
  );
  if (!found) throw new Error(`${label} missing`);
  return found;
};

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
 * Function showLanguage
 *
 * @description
 * Switches a localized field to a language with the toggle of its label row.
 *
 * @param {Opened} opened - Harness.
 * @param {string} label - Field label.
 * @param {'fr' | 'en'} locale - Language.
 *
 * @returns {Promise<void>} Completion.
 */
async function showLanguage(opened: Opened, label: string, locale: 'fr' | 'en'): Promise<void> {
  const group: HTMLElement | null = opened
    .root()
    .querySelector<HTMLElement>(`[role="group"][aria-label="Langue du champ ${label}"]`);
  const found: HTMLButtonElement | undefined = [
    ...(group?.querySelectorAll<HTMLButtonElement>('button') ?? []),
  ].find((candidate: HTMLButtonElement): boolean =>
    (candidate.textContent ?? '').includes(locale === 'en' ? 'English' : 'Français'),
  );
  if (!found) throw new Error(`${label} ${locale} button missing`);
  found.click();
  await opened.settle();
}

/**
 * Function type
 *
 * @description
 * Types into a localized control by id, switching its field to the language first when needed.
 *
 * @param {Opened} opened - Harness.
 * @param {string} id - Control id (`edit-faq-<field>-<locale>`).
 * @param {string} value - Value.
 *
 * @returns {Promise<void>} Completion.
 */
async function type(opened: Opened, id: string, value: string): Promise<void> {
  const localized: RegExpExecArray | null = /^edit-faq-(question|answer)-(fr|en)$/.exec(id);
  if (localized && !opened.root().querySelector(`#${id}`)) {
    await showLanguage(
      opened,
      localized[1] === 'answer' ? 'Réponse' : 'Question',
      localized[2] === 'en' ? 'en' : 'fr',
    );
  }
  const field: HTMLInputElement | HTMLTextAreaElement | null = opened
    .root()
    .querySelector<HTMLInputElement | HTMLTextAreaElement>(`#${id}`);
  if (!field) throw new Error(`${id} missing`);
  field.value = value;
  field.dispatchEvent(new Event('input'));
  await opened.harness.fixture.whenStable();
}

/**
 * Function submit
 *
 * @description
 * Submits the editor form.
 *
 * @param {Opened} opened - Harness.
 *
 * @returns {Promise<void>} Completion.
 */
async function submit(opened: Opened): Promise<void> {
  opened
    .root()
    .querySelector('form')
    ?.dispatchEvent(new Event('submit', { cancelable: true }));
  await opened.settle();
}

/**
 * Function confirming
 *
 * @description
 * Confirmation service answering in turn, recording each question asked.
 *
 * @param {boolean[]} answers - Answers, in order (then `false`).
 * @param {ConfirmDialogOptions[]} asked - Receives the options of each confirmation.
 *
 * @returns {Provider} Provider of the confirmation service.
 */
const confirming = (answers: boolean[], asked: ConfirmDialogOptions[] = []): Provider => ({
  provide: ConfirmDialogService,
  useValue: {
    confirm: (options: ConfirmDialogOptions): Promise<boolean> => {
      asked.push(options);
      return Promise.resolve(answers.shift() ?? false);
    },
  },
});

describe('AdminFaqPageComponent', (): void => {
  it('titles the page with its count and lists the questions in their public order', async (): Promise<void> => {
    const opened: Opened = await list([entry('b', 1), entry('a', 0)]);
    const root: HTMLElement = opened.root();
    expect(root.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'FAQ 2 questions',
    );
    expect(questions(root)).toEqual(['Question a', 'Question b']);
    expect(root.querySelector('[data-slot="faq-row"] p')?.textContent).toBe('Réponse a.\nSuite.');
    expect(root.querySelector('[data-slot="page-header-meta"]')?.textContent?.trim()).toBe(
      'Ordre affiché sur le site',
    );
    expect(root.querySelector('a[href="/admin/faq/new"]')?.textContent?.trim()).toBe(
      'Nouvelle question',
    );
    expect(root.querySelector('a[href="/admin/faq/a"]')).not.toBeNull();
    expect(TestBed.inject(Title).getTitle()).toBe('FAQ — Administration');
    // The page header holds the layout's sidebar toggle: no second bar above it.
    expect(root.querySelector('header')).toBeNull();
    expect(root.querySelectorAll('ui-sidebar-trigger')).toHaveLength(1);
    // The rows stand on the page, without a box: a hairline alone sets one apart from the next.
    const listElement: Element | null = root.querySelector('[data-slot="sortable-list"]');
    expect(listElement?.parentElement?.tagName).toBe('CONTENT-FAQ-LIST-DATAVIEW');
    const row: Element | null = root.querySelector('[data-slot="faq-row"]');
    expect(row?.classList).toContain('border-b-border');
    expect(row?.classList).toContain('rounded-none');
    expect(row?.classList).not.toContain('rounded-lg');
    const grip: HTMLButtonElement | null = root.querySelector('button[uiSortableHandle]');
    expect(grip?.getAttribute('aria-label')).toBe('Déplacer «\u00a0Question a\u00a0»');
  });

  it('says when the FAQ is empty and offers the creation', async (): Promise<void> => {
    const opened: Opened = await list([]);
    const empty: HTMLElement | null = opened
      .root()
      .querySelector<HTMLElement>('[data-slot="empty"]');
    expect(empty?.querySelector('[data-slot="empty-title"]')?.textContent?.trim()).toBe(
      'Aucune question',
    );
    expect(empty?.querySelector('a[href="/admin/faq/new"]')?.textContent?.trim()).toBe(
      'Nouvelle question',
    );
    expect(opened.root().querySelector('[data-slot="faq-count"]')?.textContent?.trim()).toBe(
      '0 question',
    );
  });

  it('stores a keyboard move with the list version and keeps the focus on the moved grip', async (): Promise<void> => {
    const opened: Opened = await list([entry('a', 0), entry('b', 1), entry('c', 2)]);
    const grip: HTMLButtonElement | null = opened
      .root()
      .querySelector<HTMLButtonElement>('button[data-entry-handle="a"]');
    grip?.focus();
    grip?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await opened.settle();
    expect(questions(opened.root())).toEqual(['Question b', 'Question a', 'Question c']);
    const call: TestRequest = opened.backend.expectOne(`${API}/order`);
    expect(call.request.method).toBe('PUT');
    expect(call.request.headers.get('if-match')).toBe('"4"');
    expect(call.request.body).toEqual({ ids: ['b', 'a', 'c'] });
    call.flush(listOf(5, [entry('b', 0), entry('a', 1), entry('c', 2)]));
    await opened.settle();
    expect(document.activeElement?.getAttribute('data-entry-handle')).toBe('a');
    expect(toasts()).toEqual([['success', 'Ordre enregistré.']]);
    expect(descriptions()).toEqual([REBUILD]);
  });

  it('keeps the grip focusable while the order is stored, without moving it again', async (): Promise<void> => {
    const opened: Opened = await list([entry('a', 0), entry('b', 1), entry('c', 2)]);
    const press = (): void => {
      opened
        .root()
        .querySelector<HTMLButtonElement>('button[data-entry-handle="a"]')
        ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    };
    opened.root().querySelector<HTMLButtonElement>('button[data-entry-handle="a"]')?.focus();
    press();
    await opened.settle();
    const grip: Element | null = document.activeElement;
    expect(grip?.getAttribute('data-entry-handle')).toBe('a');
    // Disabled, it would drop the focus of the next arrow key: it only says so.
    expect(grip?.hasAttribute('disabled')).toBe(false);
    expect(grip?.getAttribute('aria-disabled')).toBe('true');
    press();
    await opened.settle();
    expect(questions(opened.root())).toEqual(['Question b', 'Question a', 'Question c']);
    opened.backend
      .expectOne(`${API}/order`)
      .flush(listOf(5, [entry('b', 0), entry('a', 1), entry('c', 2)]));
    await opened.settle();
    expect(document.activeElement).toBe(grip);
    expect(grip?.hasAttribute('aria-disabled')).toBe(false);
  });

  it('restores the order and reloads the list after a conflicting move', async (): Promise<void> => {
    const opened: Opened = await list([entry('a', 0), entry('b', 1)]);
    opened
      .root()
      .querySelector<HTMLButtonElement>('button[data-entry-handle="b"]')
      ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    await opened.settle();
    opened.backend
      .expectOne(`${API}/order`)
      .flush(
        { code: 'content.version-mismatch' },
        { status: 412, statusText: 'Precondition Failed' },
      );
    await opened.settle();
    expect(toasts()).toEqual([
      ['warning', 'La liste a été modifiée entre-temps\u00a0: elle a été rechargée, recommencez.'],
    ]);
    opened.backend.expectOne(`${API}/entries`).flush(listOf(6, [entry('c', 0), entry('a', 1)]));
    await opened.settle();
    expect(questions(opened.root())).toEqual(['Question c', 'Question a']);
  });

  it.each([
    ['a stale version, through the reload', 412, 'content.version-mismatch'],
    ['another reason', 422, 'content.faq-order-invalid'],
  ])(
    'puts the row back and keeps the focus on its grip after a keyboard move refused for %s',
    async (_: string, status: number, code: string): Promise<void> => {
      const opened: Opened = await list([entry('a', 0), entry('b', 1), entry('c', 2)]);
      const focused = (): string | null | undefined =>
        document.activeElement?.getAttribute('data-entry-handle');
      const grip: HTMLButtonElement | null = opened
        .root()
        .querySelector<HTMLButtonElement>('button[data-entry-handle="a"]');
      grip?.focus();
      grip?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      await opened.settle();
      opened.backend.expectOne(`${API}/order`).flush({ code }, { status, statusText: 'Refused' });
      await opened.settle();
      expect(questions(opened.root())).toEqual(['Question a', 'Question b', 'Question c']);
      expect(focused()).toBe('a');
      const reloads: TestRequest[] = opened.backend.match(`${API}/entries`);
      expect(reloads).toHaveLength(status === 412 ? 1 : 0);
      reloads[0]?.flush(listOf(6, [entry('b', 0), entry('a', 1), entry('c', 2)]));
      await opened.settle();
      expect(focused()).toBe('a');
    },
  );

  it('still says why a move was refused once the list is left', async (): Promise<void> => {
    const opened: Opened = await list([entry('a', 0), entry('b', 1)]);
    opened
      .root()
      .querySelector<HTMLButtonElement>('button[data-entry-handle="a"]')
      ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await opened.settle();
    const call: TestRequest = opened.backend.expectOne(`${API}/order`);
    await opened.harness.navigateByUrl('/admin/faq/new');
    call.flush(null, { status: 503, statusText: 'Service Unavailable' });
    await opened.settle();
    expect(toasts()).toEqual([['error', 'Le service ne répond pas. Réessayez dans un moment.']]);
  });

  it('deletes a row only once confirmed, with the entry version', async (): Promise<void> => {
    const asked: ConfirmDialogOptions[] = [];
    const opened: Opened = await list(
      [entry('a', 0), entry('b', 1)],
      [confirming([false, true], asked)],
    );
    (await menuItem(opened, 0, 'Supprimer')).click();
    await opened.settle();
    opened.backend.expectNone(`${API}/entries/a`);
    expect(asked[0]).toMatchObject({
      title: 'Supprimer «\u00a0Question a\u00a0»\u00a0?',
      tone: 'danger',
    });

    (await menuItem(opened, 0, 'Supprimer')).click();
    await opened.settle();
    const call: TestRequest = opened.backend.expectOne(`${API}/entries/a`);
    expect(call.request.method).toBe('DELETE');
    expect(call.request.headers.get('if-match')).toBe('"2"');
    call.flush(listOf(5, [entry('b', 0)]));
    await opened.settle();
    expect(questions(opened.root())).toEqual(['Question b']);
    expect(toasts()).toEqual([['success', '«\u00a0Question a\u00a0» supprimée.']]);
    expect(descriptions()).toEqual([REBUILD]);
  });

  it('gives the focus back after a refused deletion, else to the next question, then to the creation link', async (): Promise<void> => {
    const opened: Opened = await list(
      [entry('a', 0), entry('b', 1)],
      [confirming([true, true, true])],
    );
    const actions = (id: string): HTMLButtonElement | null =>
      opened.root().querySelector<HTMLButtonElement>(`button[data-entry-actions="${id}"]`);
    (await menuItem(opened, 1, 'Supprimer')).click();
    await opened.settle();
    // A browser drops the focus of a button that is disabled under it.
    (document.activeElement as HTMLElement | null)?.blur();
    opened.backend
      .expectOne(`${API}/entries/b`)
      .flush(null, { status: 503, statusText: 'Service Unavailable' });
    await opened.settle();
    expect(document.activeElement).toBe(actions('b'));
    const item: HTMLButtonElement = await menuItem(opened, 0, 'Supprimer');
    item.click();
    // The confirmation returns the focus to the row's menu button.
    actions('a')?.focus();
    await opened.settle();
    opened.backend.expectOne(`${API}/entries/a`).flush(listOf(5, [entry('b', 0)]));
    await opened.settle();
    expect(document.activeElement).toBe(actions('b'));

    (await menuItem(opened, 0, 'Supprimer')).click();
    actions('b')?.focus();
    await opened.settle();
    opened.backend.expectOne(`${API}/entries/b`).flush(listOf(6, []));
    await opened.settle();
    expect(document.activeElement?.getAttribute('href')).toBe('/admin/faq/new');
    expect(document.activeElement?.closest('ui-page-header')).not.toBeNull();
  });

  it('offers to retry a failed load', async (): Promise<void> => {
    const opened: Opened = await open('/admin/faq');
    opened.backend
      .expectOne(`${API}/entries`)
      .flush(null, { status: 500, statusText: 'Server Error' });
    await opened.settle();
    expect(opened.root().textContent).toContain('Impossible de charger les questions');
    expect(opened.root().querySelector('ui-form-alerts > [data-slot="alert"]')).not.toBeNull();
    // The count stays out of the title while it is unknown: no false zero.
    expect(opened.root().querySelector('[data-slot="faq-count"]')).toBeNull();
    button(opened.root(), 'Réessayer').click();
    await opened.settle();
    opened.backend.expectOne(`${API}/entries`).flush(listOf(4, [entry('a', 0)]));
    await opened.settle();
    expect(questions(opened.root())).toEqual(['Question a']);
    // The button left with its alert: the list takes its focus.
    expect(document.activeElement?.closest('content-faq-list-dataview')).not.toBeNull();
  });
});

describe('AdminFaqEditPageComponent', (): void => {
  it('shows the question with a language selector per field, then saves it with If-Match', async (): Promise<void> => {
    const opened: Opened = await edit(entry('a', 0));
    const root: HTMLElement = opened.root();
    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Question a');
    const back: HTMLAnchorElement | null = root.querySelector('a[uiPageHeaderBack]');
    expect(back?.textContent?.trim()).toBe('FAQ');
    expect(back?.getAttribute('href')).toBe('/admin/faq');
    expect(root.textContent).toContain('Version 2');
    expect(
      [...root.querySelectorAll('[role="group"][aria-label^="Langue du champ"]')].map(
        (group: Element): string | null => group.getAttribute('aria-label'),
      ),
    ).toEqual(['Langue du champ Question', 'Langue du champ Réponse']);
    expect(root.querySelectorAll('[data-slot="field-label-row"] ui-locale-switch')).toHaveLength(2);
    expect(root.querySelector('#edit-faq-question-fr-count')?.textContent).toBe(
      'Caractères\u00a0: 10 / 200',
    );
    expect(saveStatus(root)).toBe('');
    expect(root.querySelector('button[type="submit"]')).toBeNull();
    expect(root.querySelector<HTMLInputElement>('input#edit-faq-question-fr')?.value).toBe(
      'Question a',
    );
    expect(root.querySelector<HTMLTextAreaElement>('textarea#edit-faq-answer-fr')?.value).toBe(
      'Réponse a.\nSuite.',
    );
    expect(TestBed.inject(Title).getTitle()).toBe('Question a — FAQ — Administration');

    await type(opened, 'edit-faq-answer-fr', ' Oui.\nDès janvier. ');
    expect(saveStatus(root)).toBe('Modifications non enregistrées');
    await submit(opened);
    expect(saveStatus(root)).toBe('Enregistrement…');
    const call: TestRequest = opened.backend.expectOne(`${API}/entries/a`);
    expect(call.request.method).toBe('PUT');
    expect(call.request.headers.get('if-match')).toBe('"2"');
    expect(call.request.body).toEqual({
      question: { fr: 'Question a', en: 'Question a (en)' },
      answer: { fr: 'Oui.\nDès janvier.', en: 'Answer a.' },
    });
    call.flush(
      entry('a', 0, { version: 3, answer: { fr: 'Oui.\nDès janvier.', en: 'Answer a.' } }),
    );
    await opened.settle();
    expect(root.textContent).toContain('Version 3');
    // The save bar says it: no toast repeats it.
    expect(saveStatus(root)).toBe('Enregistré');
    expect(root.querySelector('button[type="submit"]')).toBeNull();
    expect(toasts()).toEqual([]);
  });

  it('refuses an empty English text before sending, and shows the field in English', async (): Promise<void> => {
    const opened: Opened = await edit(entry('a', 0));
    await type(opened, 'edit-faq-question-en', '  ');
    await showLanguage(opened, 'Question', 'fr');
    await submit(opened);
    opened.backend.expectNone(`${API}/entries/a`);
    expect(opened.root().querySelector('#edit-faq-question-en')?.getAttribute('aria-invalid')).toBe(
      'true',
    );
    expect(opened.root().textContent).toContain(
      'Le texte anglais est obligatoire\u00a0: la question est publiée dès son enregistrement.',
    );
  });

  it('puts a notice above the form once a save is refused, until the errors are corrected', async (): Promise<void> => {
    const opened: Opened = await edit(entry('a', 0));
    const root: HTMLElement = opened.root();
    const notice = (): Element | null => root.querySelector('form [data-slot="alert"]');
    await type(opened, 'edit-faq-question-fr', '');
    root.querySelector('#edit-faq-question-fr')?.dispatchEvent(new Event('blur'));
    await opened.settle();
    // Under the field alone: a notice would push the form down under the pointer.
    expect(root.querySelector('#edit-faq-question-fr-error')).not.toBeNull();
    expect(notice()).toBeNull();
    await submit(opened);
    expect(notice()?.textContent).toContain('Corrigez les champs signalés');
    await type(opened, 'edit-faq-question-fr', 'Question');
    expect(notice()).toBeNull();
  });

  it('forgets a refused save once its changes are given up', async (): Promise<void> => {
    const opened: Opened = await edit(entry('a', 0), [
      {
        provide: ConfirmDialogService,
        useValue: { confirm: (): Promise<boolean> => Promise.resolve(true) },
      },
    ]);
    const root: HTMLElement = opened.root();
    await type(opened, 'edit-faq-answer-fr', 'Oui.');
    await submit(opened);
    opened.backend.expectOne(`${API}/entries/a`).flush(
      {
        code: 'content.faq-entry-incomplete',
        errors: [
          { field: 'answer.fr', message: 'Texte refusé.' },
          // This one had not changed: giving up the changes does not correct it.
          { field: 'question.en', message: 'Question refusée.' },
        ],
      },
      { status: 422, statusText: 'Unprocessable Entity' },
    );
    await opened.settle();
    expect(root.textContent).toContain('Texte refusé.');
    button(root, 'Abandonner').click();
    await opened.settle();
    expect(root.querySelector('form [data-slot="alert"]')).toBeNull();
    await type(opened, 'edit-faq-question-fr', '');
    // The field is being typed in: its error waits until it is left.
    expect(root.querySelector('[aria-invalid="true"]')).toBeNull();
    expect(root.querySelector('form [data-slot="alert"]')).toBeNull();
  });

  it('explains an English text refused by the API and keeps its error until it changes', async (): Promise<void> => {
    const opened: Opened = await edit(entry('a', 0));
    await type(opened, 'edit-faq-answer-en', 'Yes.');
    await submit(opened);
    opened.backend.expectOne(`${API}/entries/a`).flush(
      {
        code: 'content.faq-entry-incomplete',
        errors: [{ field: 'answer.en', message: 'Texte anglais refusé.' }],
      },
      { status: 422, statusText: 'Unprocessable Entity' },
    );
    await opened.settle();
    expect(toasts()).toEqual([['error', 'Complétez les deux langues.']]);
    expect(opened.root().textContent).toContain('Texte anglais refusé.');
    await type(opened, 'edit-faq-answer-en', 'Yes, from January.');
    expect(opened.root().textContent).not.toContain('Texte anglais refusé.');
  });

  it('offers to reload after a version conflict', async (): Promise<void> => {
    const opened: Opened = await edit(entry('a', 0));
    await type(opened, 'edit-faq-question-fr', 'Autre');
    await submit(opened);
    opened.backend
      .expectOne(`${API}/entries/a`)
      .flush(
        { code: 'content.version-mismatch' },
        { status: 412, statusText: 'Precondition Failed' },
      );
    await opened.settle();
    expect(opened.root().textContent).toContain(
      'La question a été modifiée ailleurs depuis son ouverture.',
    );
    // The save may start far below the alert: the focus brings it into view, « Recharger » one Tab away.
    expect(document.activeElement).toBe(
      opened.root().querySelector('[data-slot="alert"][data-variant="warning"]'),
    );
    const reload: HTMLButtonElement = button(opened.root(), 'Recharger');
    expect(document.activeElement?.contains(reload)).toBe(true);
    reload.focus();
    reload.click();
    await opened.settle();
    opened.backend.expectOne(`${API}/entries/a`).flush(entry('a', 0, { version: 5 }));
    await opened.settle();
    expect(opened.root().textContent).not.toContain('modifiée ailleurs');
    expect(opened.root().textContent).toContain('Version 5');
    // The button left with the alert: the form takes its focus.
    expect(document.activeElement).toBe(opened.root().querySelector('form'));
  });

  it('asks before leaving a dirty form', async (): Promise<void> => {
    const confirm: Mock<() => Promise<boolean>> = vi.fn((): Promise<boolean> =>
      Promise.resolve(false),
    );
    const opened: Opened = await edit(entry('a', 0), [
      { provide: ConfirmDialogService, useValue: { confirm } },
    ]);
    await type(opened, 'edit-faq-question-fr', 'Autre');
    await TestBed.inject(Router).navigateByUrl('/admin/faq');
    await opened.settle();
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Quitter sans enregistrer\u00a0?' }),
    );
    expect(TestBed.inject(Router).url).toBe('/admin/faq/a');
  });

  it('creates a question and gives the page its address, the focus still in its field', async (): Promise<void> => {
    const opened: Opened = await open('/admin/faq/new');
    expect(opened.root().querySelector('h1')?.textContent?.trim()).toBe('Nouvelle question');
    expect(TestBed.inject(Title).getTitle()).toBe('Nouvelle question — FAQ — Administration');
    expect(saveStatus(opened.root())).toBe('Pas encore enregistrée');
    await type(opened, 'edit-faq-question-fr', 'Disponible ?');
    await type(opened, 'edit-faq-question-en', 'Available?');
    await type(opened, 'edit-faq-answer-fr', 'Oui.');
    await type(opened, 'edit-faq-answer-en', 'Yes.');
    document.body.append(opened.harness.fixture.nativeElement);
    const field: HTMLElement | null = opened.root().querySelector('#edit-faq-question-en');
    field?.focus();
    await submit(opened);
    const call: TestRequest = opened.backend.expectOne(`${API}/entries`);
    expect(call.request.method).toBe('POST');
    expect(call.request.body).toEqual({
      question: { fr: 'Disponible ?', en: 'Available?' },
      answer: { fr: 'Oui.', en: 'Yes.' },
    });
    call.flush(
      entry('n', 3, {
        version: 1,
        question: { fr: 'Disponible ?', en: 'Available?' },
        answer: { fr: 'Oui.', en: 'Yes.' },
      }),
    );
    await opened.settle();
    opened.backend.expectNone(`${API}/entries/n`);
    expect(TestBed.inject(Router).url).toBe('/admin/faq/n');
    expect(document.activeElement).toBe(field);
    expect(opened.root().querySelector('h1')?.textContent?.trim()).toBe('Disponible ?');
    expect(TestBed.inject(Title).getTitle()).toBe('Disponible ? — FAQ — Administration');
    expect(saveStatus(opened.root())).toBe('Enregistré');
    expect(toasts()).toEqual([['success', '«\u00a0Disponible ?\u00a0» ajoutée.']]);
  });

  it('deletes the question once confirmed, then returns to the list', async (): Promise<void> => {
    const opened: Opened = await edit(entry('a', 0), [confirming([true])]);
    button(opened.root(), 'Supprimer').click();
    await opened.settle();
    const call: TestRequest = opened.backend.expectOne(`${API}/entries/a`);
    expect(call.request.method).toBe('DELETE');
    call.flush(listOf(5, []));
    await opened.settle();
    expect(TestBed.inject(Router).url).toBe('/admin/faq');
    opened.backend.expectOne(`${API}/entries`).flush(listOf(5, []));
    expect(toasts()).toEqual([['success', '«\u00a0Question a\u00a0» supprimée.']]);
  });

  it('discards the changes once confirmed, then gives the focus to the form', async (): Promise<void> => {
    const opened: Opened = await edit(entry('a', 0), [confirming([false, true])]);
    const root: HTMLElement = opened.root();
    document.body.append(opened.harness.fixture.nativeElement);
    await type(opened, 'edit-faq-question-fr', 'Autre');
    const discard: HTMLButtonElement = button(root, 'Abandonner');
    discard.focus();
    discard.click();
    await opened.settle();
    expect(root.querySelector<HTMLInputElement>('#edit-faq-question-fr')?.value).toBe('Autre');
    discard.click();
    await opened.settle();
    expect(root.querySelector<HTMLInputElement>('#edit-faq-question-fr')?.value).toBe('Question a');
    expect(saveStatus(root)).toBe('');
    expect(document.activeElement?.id).toBe('edit-faq-form');
  });

  it('marks the language whose text is missing, then in error', async (): Promise<void> => {
    const opened: Opened = await edit(entry('a', 0));
    const english = (): string | undefined =>
      opened
        .root()
        .querySelectorAll('[aria-label="Langue du champ Question"] button')[1]
        ?.textContent?.replace(/\s+/g, ' ')
        .trim();
    expect(english()).not.toContain('à compléter');
    await type(opened, 'edit-faq-question-en', '');
    expect(english()).toContain('à compléter');
    await submit(opened);
    expect(english()).toContain('à corriger');
  });

  it('focuses the first field in error of a save refused by the form, then by the server', async (): Promise<void> => {
    const opened: Opened = await edit(entry('a', 0));
    const root: HTMLElement = opened.root();
    await type(opened, 'edit-faq-answer-en', '');
    await showLanguage(opened, 'Réponse', 'fr');
    root.querySelector<HTMLInputElement>('#edit-faq-question-fr')?.focus();
    await submit(opened);
    opened.backend.expectNone(`${API}/entries/a`);
    // The French answer is replaced by the English one, which holds the error.
    expect(document.activeElement?.id).toBe('edit-faq-answer-en');

    await type(opened, 'edit-faq-answer-en', 'Answer.');
    await submit(opened);
    opened.backend
      .expectOne(`${API}/entries/a`)
      .flush(
        { code: 'request.invalid', errors: [{ field: 'question.en', message: 'Refusée.' }] },
        { status: 400, statusText: 'Bad Request' },
      );
    await opened.settle();
    expect(document.activeElement?.id).toBe('edit-faq-question-en');
  });

  it('does not save with Ctrl+S behind an open dialog', async (): Promise<void> => {
    const opened: Opened = await edit(entry('a', 0));
    await type(opened, 'edit-faq-question-fr', 'Autre');
    const dialog: HTMLElement = document.createElement('div');
    dialog.setAttribute('aria-modal', 'true');
    document.body.append(dialog);
    const event: KeyboardEvent = new KeyboardEvent('keydown', {
      key: 's',
      ctrlKey: true,
      cancelable: true,
    });
    window.dispatchEvent(event);
    dialog.remove();
    await opened.settle();
    // Still no "save page" of the browser.
    expect(event.defaultPrevented).toBe(true);
    opened.backend.expectNone(`${API}/entries/a`);
  });

  it('says the question cannot be found', async (): Promise<void> => {
    const opened: Opened = await open('/admin/faq/x');
    opened.backend
      .expectOne(`${API}/entries/x`)
      .flush({ code: 'content.not-found' }, { status: 404, statusText: 'Not Found' });
    await opened.settle();
    expect(opened.root().textContent).toContain('Question introuvable');
    expect(opened.root().querySelector('h1')?.textContent?.trim()).toBe('Question');
    expect(opened.root().querySelector('a[uiPageHeaderBack]')?.getAttribute('href')).toBe(
      '/admin/faq',
    );
    expect(TestBed.inject(Title).getTitle()).toBe('Question introuvable — FAQ — Administration');
  });

  it('guards unsaved changes on unload and saves them with Ctrl+S', async (): Promise<void> => {
    const opened: Opened = await edit(entry('a', 0));
    const clean: Event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
    await type(opened, 'edit-faq-question-fr', 'Autre');
    const dirty: Event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true }));
    await opened.settle();
    const call: TestRequest = opened.backend.expectOne(`${API}/entries/a`);
    expect(call.request.method).toBe('PUT');
    call.flush(entry('a', 0, { version: 2, question: { fr: 'Autre', en: 'Question a' } }));
    await opened.settle();
  });

  it('keeps the question when its deletion is cancelled', async (): Promise<void> => {
    const opened: Opened = await edit(entry('a', 0), [confirming([false])]);
    button(opened.root(), 'Supprimer').click();
    await opened.settle();
    opened.backend.expectNone(`${API}/entries/a`);
    expect(TestBed.inject(Router).url).toBe('/admin/faq/a');
  });

  it('toasts a save refused by the server', async (): Promise<void> => {
    const opened: Opened = await edit(entry('a', 0));
    await type(opened, 'edit-faq-question-fr', 'Autre');
    await submit(opened);
    opened.backend
      .expectOne(`${API}/entries/a`)
      .flush({ code: 'internal' }, { status: 500, statusText: 'Server Error' });
    await opened.settle();
    expect(toasts()[0]?.[0]).toBe('error');
    expect(opened.root().textContent).not.toContain('modifiée ailleurs');
  });

  it('asks for both languages when the API finds the question incomplete', async (): Promise<void> => {
    const opened: Opened = await edit(entry('a', 0));
    await type(opened, 'edit-faq-question-fr', 'Autre');
    await submit(opened);
    opened.backend
      .expectOne(`${API}/entries/a`)
      .flush(
        { code: 'content.faq-entry-incomplete' },
        { status: 422, statusText: 'Unprocessable Entity' },
      );
    await opened.settle();
    expect(toasts()).toEqual([['error', 'Complétez les deux langues.']]);
  });
});

import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import localeFr from '@angular/common/locales/fr';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { LOCALE_ID, type Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { AdminProject } from '@vfortin/content-web-data-access/admin';
import { type ConfirmDialogOptions, ConfirmDialogService, ToastService } from '@vfortin/ui';
import { ADMIN_CONTENT_ROUTES } from '@internal/content-web-feature-admin/lib/admin-content.routes';
import { NOTES, publication } from '@internal/content-web-feature-admin/lib/testing/publications';

// The plural rules of the French build, for the counts of the list.
registerLocaleData(localeFr);

// The pages are lazy: loaded by the first test that opens one, the editor would outlast the toast that this test reads.
beforeAll(async (): Promise<void> => {
  await Promise.all([
    import('@internal/content-web-feature-admin/lib/ui/pages/admin-projects-page/admin-projects-page.component'),
    import('@internal/content-web-feature-admin/lib/ui/pages/admin-project-edit-page/admin-project-edit-page.component'),
    import('@internal/content-web-feature-admin/lib/ui/pages/admin-article-preview-page/admin-article-preview-page.component'),
  ]);
}, 30_000);

/**
 * Constant API
 *
 * @description
 * Collection of the publications in the administration API.
 */
const API: string = '/api/content/admin/articles';

/**
 * Constant REBUILD
 *
 * @description
 * Notice under the toast of a write that changes the public site.
 */
const REBUILD: string = 'Le site sera mis à jour automatiquement après les modifications.';

/** Refusal of a version that is no longer the stored one. */
const MISMATCH: { readonly status: number; readonly statusText: string } = {
  status: 412,
  statusText: 'Precondition Failed',
};

/** Opened page of the administration. */
interface Opened {
  readonly backend: HttpTestingController;
  readonly harness: RouterTestingHarness;
  readonly root: () => HTMLElement;
  readonly settle: () => Promise<void>;
}

/** Yields one timer turn. */
const flush = (): Promise<unknown> =>
  new Promise((resolve: (value: unknown) => void): ReturnType<typeof setTimeout> =>
    setTimeout(resolve),
  );

/** Text without its runs of spaces, no-break ones included. */
const plain = (text: string | null | undefined): string => (text ?? '').replace(/\s+/g, ' ').trim();

/** Type, message and description of the queued toasts, oldest first. */
const toasts = (): (readonly string[])[] =>
  TestBed.inject<ToastService>(ToastService)
    .toasts()
    .map((toast): readonly string[] => [
      toast.type,
      plain(toast.message),
      ...(toast.description ? [plain(toast.description)] : []),
    ]);

/** Accessible name of the element that has the focus. */
const focused = (): string =>
  plain(document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent);

/**
 * Function confirming
 *
 * @description
 * Confirmation double that answers every question alike and keeps what was asked.
 *
 * @param {boolean} answer - Answer.
 * @param {ConfirmDialogOptions[]} asked - Receives the questions.
 *
 * @returns {Provider} Provider of the double.
 */
const confirming = (answer: boolean, asked: ConfirmDialogOptions[]): Provider => ({
  provide: ConfirmDialogService,
  useValue: {
    confirm: (options: ConfirmDialogOptions): Promise<boolean> => {
      asked.push(options);
      return Promise.resolve(answer);
    },
  },
});

/**
 * Function open
 *
 * @description
 * Opens an address of the administration, in the French source build.
 *
 * @param {string} url - Address.
 * @param {Provider[]} [providers] - Extra providers.
 *
 * @returns {Promise<Opened>} The page, its requests still to be answered.
 */
async function open(url: string, providers: Provider[] = []): Promise<Opened> {
  TestBed.configureTestingModule({
    providers: [
      { provide: LOCALE_ID, useValue: 'fr' },
      ...providers,
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter(
        [{ path: 'admin/articles', children: ADMIN_CONTENT_ROUTES }],
        withComponentInputBinding(),
      ),
    ],
  });
  const backend: HttpTestingController =
    TestBed.inject<HttpTestingController>(HttpTestingController);
  const harness: RouterTestingHarness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url);
  await flush();
  return {
    backend,
    harness,
    root: (): HTMLElement => harness.routeNativeElement as HTMLElement,
    settle: async (): Promise<void> => {
      await flush();
      await harness.fixture.whenStable();
    },
  };
}

/** Answers the pending read of the list, at list version 4 unless told otherwise. */
const answerList = (
  backend: HttpTestingController,
  member: readonly AdminProject[],
  version: number = 4,
): void => backend.expectOne(API).flush({ version, member, totalItems: member.length });

/**
 * Function list
 *
 * @description
 * Opens the list, or its order, and answers its load.
 *
 * @param {readonly AdminProject[]} member - Publications, in the stored order.
 * @param {Provider[]} [providers] - Extra providers.
 * @param {string} [url] - Address, with its query parameters.
 *
 * @returns {Promise<Opened>} The page.
 */
async function list(
  member: readonly AdminProject[],
  providers: Provider[] = [],
  url: string = '/admin/articles',
): Promise<Opened> {
  const opened: Opened = await open(url, providers);
  answerList(opened.backend, member);
  await opened.settle();
  return opened;
}

/** Button of a page by its text. */
const button = (root: HTMLElement, label: string): HTMLButtonElement => {
  const found: HTMLButtonElement | undefined = [...root.querySelectorAll('button')].find(
    (candidate: HTMLButtonElement): boolean => plain(candidate.textContent) === label,
  );
  if (!found) throw new Error(`${label} missing`);
  return found;
};

/** Entries of the open menu, which the CDK renders outside the page. */
const menuItems = (): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>(
    '[data-slot="dropdown-menu-content"] [data-slot="dropdown-menu-item"]',
  ),
];

/**
 * Function choose
 *
 * @description
 * Opens a menu and chooses one of its entries.
 *
 * @param {Opened} opened - Page.
 * @param {string} name - Accessible name of the menu button.
 * @param {string} label - Start of the text of the entry.
 *
 * @returns {Promise<void>} Completion once the choice is handled.
 */
async function choose(opened: Opened, name: string, label: string): Promise<void> {
  const trigger: HTMLButtonElement | undefined = [
    ...opened.root().querySelectorAll<HTMLButtonElement>('button[aria-label]'),
  ].find(
    (candidate: HTMLButtonElement): boolean => plain(candidate.getAttribute('aria-label')) === name,
  );
  if (!trigger) throw new Error(`${name} missing`);
  trigger.click();
  await opened.harness.fixture.whenStable();
  const item: HTMLElement | undefined = menuItems().find((candidate: HTMLElement): boolean =>
    plain(candidate.textContent).startsWith(label),
  );
  if (!item) throw new Error(`${label} missing`);
  item.click();
  await opened.settle();
}

/** Titles of the rows of the order, from top to bottom. */
const sorted = (root: HTMLElement): string[] =>
  [...root.querySelectorAll('[data-slot="order-title"]')].map((title: Element): string =>
    plain(title.textContent),
  );

/** Presses an arrow key on the grip of a publication. */
const press = (root: HTMLElement, id: string, key: string): void => {
  const grip: HTMLButtonElement | null = root.querySelector<HTMLButtonElement>(
    `button[data-entry-handle="${id}"]`,
  );
  if (!grip) throw new Error(`${id} grip missing`);
  grip.focus();
  grip.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
};

/** Takes the focus away, as a browser does when the button that holds it is disabled: jsdom leaves it there. */
const dropFocus = (): void => (document.activeElement as HTMLElement | null)?.blur();

describe('order of the articles', (): void => {
  const a: AdminProject = publication('a', { position: 0 });
  const b: AdminProject = publication('b', { position: 1 });
  const c: AdminProject = publication('c', { position: 2, status: 'draft' });
  const d: AdminProject = publication('d', { position: 3, status: 'draft' });
  const ORDER: string = '/admin/articles?view=order';

  it('opens from the list as a step of the history, which « Terminé » takes back', async (): Promise<void> => {
    const { harness, root, settle } = await list([a, b], [], '/admin/articles?q=titre');
    const router: Router = TestBed.inject<Router>(Router);
    // The harness starts without the initial navigation, which is what makes the router follow the history.
    router.setUpLocationChangeListener();
    button(root(), 'Réorganiser').click();
    await settle();
    expect(router.url).toBe('/admin/articles?q=titre&view=order');
    expect(plain(root().querySelector('h1')?.textContent)).toBe('Ordre des articles');
    expect(sorted(root())).toEqual(['Titre a', 'Titre b']);
    expect(root().querySelector('table')).toBeNull();
    button(root(), 'Terminé').click();
    await settle();
    await harness.fixture.whenStable();
    expect(router.url).toBe('/admin/articles?q=titre');
    expect(root().querySelector('table')).not.toBeNull();
  });

  it('takes the place of the order in the history when its address was opened directly', async (): Promise<void> => {
    const { root, settle } = await list([a, b], [], ORDER);
    expect(sorted(root())).toEqual(['Titre a', 'Titre b']);
    button(root(), 'Terminé').click();
    await settle();
    expect(TestBed.inject<Router>(Router).url).toBe('/admin/articles');
  });

  it('is offered from two publications up', async (): Promise<void> => {
    const { root } = await list([a], [], ORDER);
    expect(root().querySelector('table')).not.toBeNull();
    expect(root().textContent).not.toContain('Réorganiser');
  });

  it('moves the row first, saves the whole order at the version of the list and keeps the focus on the grip', async (): Promise<void> => {
    const { backend, root, settle } = await list([a, b, c], [], ORDER);
    press(root(), 'a', 'ArrowDown');
    await settle();
    expect(sorted(root())).toEqual(['Titre b', 'Titre a', 'Titre c']);
    const call: TestRequest = backend.expectOne(`${API}/order`);
    expect(call.request.method).toBe('PUT');
    expect(call.request.headers.get('if-match')).toBe('"4"');
    expect(call.request.body).toEqual({ ids: ['b', 'a', 'c'] });
    call.flush({ version: 5, member: [b, a, c], totalItems: 3 });
    await settle();
    expect(toasts()).toEqual([['success', 'Ordre enregistré.', REBUILD]]);
    expect(focused()).toBe('Déplacer « Titre a »');
  });

  it('does not speak of the site when only drafts changed places', async (): Promise<void> => {
    const { backend, root, settle } = await list([a, c, d], [], ORDER);
    press(root(), 'd', 'ArrowUp');
    await settle();
    backend.expectOne(`${API}/order`).flush({ version: 5, member: [a, d, c], totalItems: 3 });
    await settle();
    expect(toasts()).toEqual([['success', 'Ordre enregistré.']]);
  });

  it('puts the row back when the service refuses, the focus still on its grip', async (): Promise<void> => {
    const { backend, root, settle } = await list([a, b], [], ORDER);
    press(root(), 'a', 'ArrowDown');
    await settle();
    backend
      .expectOne(`${API}/order`)
      .flush(null, { status: 503, statusText: 'Service Unavailable' });
    await settle();
    expect(sorted(root())).toEqual(['Titre a', 'Titre b']);
    expect(toasts()).toEqual([['error', 'Le service ne répond pas. Réessayez dans un moment.']]);
    expect(focused()).toBe('Déplacer « Titre a »');
  });

  it('still says why a move was refused once the order is left', async (): Promise<void> => {
    const { backend, harness, root, settle } = await list([a, b], [], ORDER);
    press(root(), 'a', 'ArrowDown');
    await settle();
    const call: TestRequest = backend.expectOne(`${API}/order`);
    await harness.navigateByUrl('/admin/articles/new');
    call.flush(null, { status: 503, statusText: 'Service Unavailable' });
    await settle();
    expect(toasts()).toEqual([['error', 'Le service ne répond pas. Réessayez dans un moment.']]);
  });

  it('reads the list again when it changed meanwhile', async (): Promise<void> => {
    const { backend, root, settle } = await list([a, b], [], ORDER);
    press(root(), 'a', 'ArrowDown');
    await settle();
    backend.expectOne(`${API}/order`).flush({ code: 'content.version-mismatch' }, MISMATCH);
    await settle();
    answerList(backend, [b, c, a], 7);
    await settle();
    expect(toasts()).toEqual([
      ['warning', 'La liste a été modifiée entre-temps : elle a été rechargée, recommencez.'],
    ]);
    expect(sorted(root())).toEqual(['Titre b', 'Titre c', 'Titre a']);
    press(root(), 'a', 'ArrowUp');
    await settle();
    expect(backend.expectOne(`${API}/order`).request.headers.get('if-match')).toBe('"7"');
  });

  it('gives the table the order of the site: the articles, then the projects', async (): Promise<void> => {
    const { root } = await list([a, publication('n', { position: 1, taxonomy: NOTES }), b]);
    expect(
      [...root().querySelectorAll('tbody tr a')].map((title: Element): string =>
        plain(title.textContent),
      ),
    ).toEqual(['Titre n', 'Titre a', 'Titre b']);
  });
});

describe('row menu of the articles', (): void => {
  it('copies an article and opens the copy in the editor', async (): Promise<void> => {
    const opened: Opened = await list([publication('a')]);
    const { backend, settle } = opened;
    await choose(opened, 'Actions pour « Titre a »', 'Dupliquer');
    const copy: AdminProject = publication('copy', { status: 'draft', version: 1 });
    const call: TestRequest = backend.expectOne(`${API}/a/duplicate`);
    expect(call.request.method).toBe('POST');
    call.flush(copy, { status: 201, statusText: 'Created' });
    await settle();
    for (const read of backend.match(API))
      read.flush({ version: 5, member: [publication('a'), copy], totalItems: 2 });
    await settle();
    expect(toasts()).toEqual([['success', 'Copie créée, en brouillon.']]);
    expect(TestBed.inject<Router>(Router).url).toBe('/admin/articles/copy');
  });

  it('deletes a draft once confirmed, the focus going to the row that takes its place', async (): Promise<void> => {
    const asked: ConfirmDialogOptions[] = [];
    const drafts: AdminProject[] = ['a', 'b', 'c'].map(
      (id: string, position: number): AdminProject =>
        publication(id, { position, status: 'draft' }),
    );
    const opened: Opened = await list(drafts, [confirming(true, asked)]);
    const { backend, root, settle } = opened;
    for (const box of [
      ...root().querySelectorAll<HTMLInputElement>('tbody ui-checkbox input'),
    ].slice(1))
      box.click();
    await settle();
    const selected = (): string =>
      plain(root().querySelector('[data-slot="selection-bar-count"]')?.textContent);
    expect(selected()).toBe('2 sélectionnés');
    await choose(opened, 'Actions pour « Titre b »', 'Supprimer');
    expect(asked.map(({ title, tone }: ConfirmDialogOptions) => [plain(title), tone])).toEqual([
      ['Supprimer « Titre b » ?', 'danger'],
    ]);
    const call: TestRequest = backend.expectOne(`${API}/b`);
    expect(call.request.method).toBe('DELETE');
    expect(call.request.headers.get('if-match')).toBe('"2"');
    call.flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    for (const read of backend.match(API))
      read.flush({ version: 5, member: [drafts[0], drafts[2]], totalItems: 2 });
    await settle();
    expect(root().querySelectorAll('tbody tr')).toHaveLength(2);
    expect(selected()).toBe('1 sélectionné');
    expect(toasts()).toEqual([['success', '« Titre b » supprimé.']]);
    expect(focused()).toBe('Actions pour « Titre c »');
  });

  it('deletes nothing when the question is declined, nor for a published article', async (): Promise<void> => {
    const asked: ConfirmDialogOptions[] = [];
    const opened: Opened = await list(
      [publication('a'), publication('b', { position: 1, status: 'draft' })],
      [confirming(false, asked)],
    );
    await choose(opened, 'Actions pour « Titre b »', 'Supprimer');
    expect(asked).toHaveLength(1);
    await choose(opened, 'Actions pour « Titre a »', 'Supprimer');
    expect(asked).toHaveLength(1);
    opened.backend.expectNone(`${API}/a`);
    opened.backend.expectNone(`${API}/b`);
  });

  it('reads the list again when the article is already gone', async (): Promise<void> => {
    const opened: Opened = await list(
      [publication('a'), publication('b', { position: 1, status: 'draft' })],
      [confirming(true, [])],
    );
    const { backend, root, settle } = opened;
    await choose(opened, 'Actions pour « Titre b »', 'Supprimer');
    backend.expectOne(`${API}/b`).flush(null, { status: 404, statusText: 'Not Found' });
    await settle();
    answerList(backend, [publication('a')]);
    await settle();
    expect(toasts()).toEqual([['warning', 'L’article n’existe plus : la liste a été rechargée.']]);
    expect(root().querySelectorAll('tbody tr')).toHaveLength(1);
    expect(focused()).toBe('Actions pour « Titre a »');
  });

  it('gives the focus back to the row after a refused change', async (): Promise<void> => {
    const opened: Opened = await list(
      [publication('a', { status: 'draft' }), publication('b', { position: 1 })],
      [confirming(true, [])],
    );
    const { backend, settle } = opened;
    for (const [title, label, url] of [
      ['Titre a', 'Publier', `${API}/a/publish`],
      ['Titre a', 'Dupliquer', `${API}/a/duplicate`],
      ['Titre a', 'Supprimer', `${API}/a`],
      ['Titre b', 'Dépublier', `${API}/b/unpublish`],
      ['Titre b', 'Mettre en avant', `${API}/b`],
    ] as const) {
      await choose(opened, `Actions pour « ${title} »`, label);
      dropFocus();
      backend.expectOne(url).flush(null, { status: 503, statusText: 'Service Unavailable' });
      await settle();
      expect(focused(), label).toBe(`Actions pour « ${title} »`);
    }
  });

  it('reports a change whose answer comes after the list is left', async (): Promise<void> => {
    const opened: Opened = await list([publication('a', { status: 'draft' })]);
    const { backend, harness, settle } = opened;
    await choose(opened, 'Actions pour « Titre a »', 'Publier');
    const call: TestRequest = backend.expectOne(`${API}/a/publish`);
    await harness.navigateByUrl('/admin/articles/new');
    call.flush(publication('a', { version: 3 }));
    await settle();
    expect(toasts()).toEqual([['success', '« Titre a » publié.', REBUILD]]);
  });

  it('gives the focus of « Réessayer » to the next failure, then to the list', async (): Promise<void> => {
    const { backend, root, settle } = await open('/admin/articles');
    const retry = async (): Promise<void> => {
      await settle();
      button(root(), 'Réessayer').focus();
      button(root(), 'Réessayer').click();
      await settle();
    };
    const fail = (): void =>
      backend.expectOne(API).flush(null, { status: 503, statusText: 'Service Unavailable' });
    fail();
    await retry();
    fail();
    await settle();
    expect(focused()).toBe('Réessayer');
    await retry();
    answerList(backend, [publication('a')]);
    await settle();
    const place: Element | null = document.activeElement;
    expect(place?.closest('content-project-list-dataview')).not.toBeNull();
    // A search field would open the keyboard of a phone.
    expect(place?.tagName).not.toBe('INPUT');
  });

  it('puts a project forward on the home page, and offers it to projects only', async (): Promise<void> => {
    const opened: Opened = await list([
      publication('a', { position: 1 }),
      publication('n', { taxonomy: NOTES }),
    ]);
    const { backend, settle } = opened;
    await choose(opened, 'Actions pour « Titre a »', 'Mettre en avant');
    const call: TestRequest = backend.expectOne(`${API}/a`);
    expect(call.request.method).toBe('PUT');
    expect(call.request.body.featured).toBe(true);
    call.flush(publication('a', { position: 1, version: 3, featured: true }));
    await settle();
    expect(toasts()).toEqual([['success', '« Titre a » mis en avant.', REBUILD]]);
    expect(focused()).toBe('Actions pour « Titre a »');
    await expect(
      choose(opened, 'Actions pour « Titre n »', 'Mettre en avant'),
    ).rejects.toThrowError('missing');
  });

  it('starts an empty list with its first article', async (): Promise<void> => {
    const { root } = await list([]);
    const link: HTMLAnchorElement | null =
      root().querySelector<HTMLAnchorElement>('[data-slot="empty"] a');
    expect(plain(link?.textContent)).toBe('Nouvel article');
    expect(link?.getAttribute('href')).toBe('/admin/articles/new');
  });
});

describe('menu of the article editor', (): void => {
  /** Opens the editor of a publication and answers its load. */
  const edit = async (current: AdminProject, providers: Provider[] = []): Promise<Opened> => {
    const opened: Opened = await open(`/admin/articles/${current.id}`, providers);
    opened.backend.expectOne(`${API}/${current.id}`).flush(current);
    await opened.settle();
    return opened;
  };

  it('leads a draft to its preview and a published article to its page', async (): Promise<void> => {
    const { root } = await edit(publication('a', { status: 'draft' }));
    const actions: HTMLElement | null = root().querySelector('[data-slot="page-header-actions"]');
    expect(plain(actions?.querySelector('a')?.textContent)).toBe('Aperçu');
    expect(actions?.querySelector('a')?.getAttribute('href')).toBe('/admin/articles/a/preview');
  });

  it('copies the saved version only: unsaved changes would stay behind', async (): Promise<void> => {
    const opened: Opened = await edit(publication('a', { status: 'draft' }));
    const { backend, root, settle } = opened;
    const title: HTMLInputElement | null = root().querySelector<HTMLInputElement>('#edit-title-fr');
    if (!title) throw new Error('title missing');
    title.value = 'Autre titre';
    title.dispatchEvent(new Event('input'));
    await settle();
    await choose(opened, 'Autres actions', 'Dupliquer');
    expect(menuItems()[0]?.getAttribute('aria-disabled')).toBe('true');
    expect(plain(menuItems()[0]?.textContent)).toContain('Enregistrez d’abord les modifications.');
    backend.expectNone(`${API}/a/duplicate`);
  });

  it('deletes a draft and goes back to the list, without asking about its unsaved changes', async (): Promise<void> => {
    const asked: ConfirmDialogOptions[] = [];
    const opened: Opened = await edit(publication('a', { status: 'draft' }), [
      confirming(true, asked),
    ]);
    const { backend, root, settle } = opened;
    const title: HTMLInputElement | null = root().querySelector<HTMLInputElement>('#edit-title-fr');
    if (!title) throw new Error('title missing');
    title.value = 'Autre titre';
    title.dispatchEvent(new Event('input'));
    await settle();
    await choose(opened, 'Autres actions', 'Supprimer');
    backend
      .expectOne((request): boolean => request.method === 'DELETE' && request.url === `${API}/a`)
      .flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    answerList(backend, []);
    await settle();
    expect(asked.map(({ title: question }: ConfirmDialogOptions) => plain(question))).toEqual([
      'Supprimer « Titre a » ?',
    ]);
    expect(toasts()).toEqual([['success', '« Titre a » supprimé.']]);
    expect(TestBed.inject<Router>(Router).url).toBe('/admin/articles');
  });
});

describe('AdminArticlePreviewPageComponent', (): void => {
  /**
   * Function answerPreview
   *
   * @description
   * Answers the pending read of a preview with an article of one section.
   *
   * @param {HttpTestingController} backend - HTTP double.
   * @param {'fr' | 'en'} locale - Language expected in the request.
   * @param {string} title - Title in that language.
   *
   * @returns {void}
   */
  const answerPreview = (
    backend: HttpTestingController,
    locale: 'fr' | 'en',
    title: string,
  ): void =>
    backend.expectOne(`${API}/a/preview?locale=${locale}`).flush({
      slug: 'a',
      title,
      summary: 'Résumé',
      periodLabel: '2026',
      techs: [],
      featured: false,
      lead: 'Chapô',
      client: 'Client',
      role: 'Rôle',
      place: 'Lieu',
      siteUrl: null,
      cover: null,
      seo: { title, description: 'Résumé', keywords: [] },
      taxonomy: { category: { key: 'projects', label: 'Projets' }, tags: [] },
      article: {
        type: 'doc',
        content: [
          { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Partie' }] },
          { type: 'paragraph', content: [{ type: 'text', text: 'Texte.' }] },
        ],
      },
    });

  /** Opens the preview of a publication and answers its two reads. */
  const preview = async (current: AdminProject): Promise<Opened> => {
    const opened: Opened = await open('/admin/articles/a/preview');
    opened.backend.expectOne(`${API}/a`).flush(current);
    answerPreview(opened.backend, 'fr', 'Titre a');
    await opened.settle();
    return opened;
  };

  const draft: AdminProject = publication('a', { status: 'draft' });

  it('shows the saved version as the site will, in French then in English', async (): Promise<void> => {
    const { backend, root, settle } = await preview(draft);
    const heading = (): string[] =>
      [...root().querySelectorAll('h1')].map((h: Element): string => plain(h.textContent));
    expect(heading()).toEqual(['Titre a']);
    expect(plain(root().querySelector('ui-page-header')?.textContent)).toContain(
      'Version enregistrée',
    );
    expect(root().querySelector('ui-page-header a')?.getAttribute('href')).toBe(
      '/admin/articles/a',
    );
    button(root(), 'EnglishEN').click();
    await settle();
    // The French article stays while the English one loads.
    expect(heading()).toEqual(['Titre a']);
    answerPreview(backend, 'en', 'Title a');
    await settle();
    expect(heading()).toEqual(['Title a']);
    expect(root().querySelector<HTMLElement>('content-article-preview')?.lang).toBe('en');
  });

  it('names what is missing to publish, and what stands in for it in English', async (): Promise<void> => {
    const { backend, root, settle } = await preview({ ...draft, missing: ['title.en'] });
    const notice = (): string => plain(root().querySelector('[data-slot="alert"]')?.textContent);
    expect(notice()).toContain('Il manque des textes pour publier cet article');
    expect(notice()).toContain('Titre (anglais)');
    expect(notice()).not.toContain('le français remplace');
    expect(button(root(), 'Publier').disabled).toBe(true);
    button(root(), 'EnglishEN').click();
    answerPreview(backend, 'en', 'Titre a');
    await settle();
    expect(notice()).toContain('Ici, le français remplace ceux qui manquent en anglais.');
  });

  it('says that there is no English article instead of showing the French one', async (): Promise<void> => {
    const { backend, root, settle } = await preview({ ...draft, missing: ['article.en'] });
    button(root(), 'EnglishEN').click();
    answerPreview(backend, 'en', 'Titre a');
    await settle();
    expect(plain(root().querySelector('[data-slot="empty-title"]')?.textContent)).toBe(
      'Pas encore de version anglaise',
    );
    expect(root().querySelector('content-article-preview')).toBeNull();
  });

  it('publishes a complete draft, then gives the focus to its public page', async (): Promise<void> => {
    const { backend, root, settle } = await preview(draft);
    const publish: HTMLButtonElement = button(root(), 'Publier');
    publish.focus();
    publish.click();
    const call: TestRequest = backend.expectOne(`${API}/a/publish`);
    expect(call.request.headers.get('if-match')).toBe('"2"');
    call.flush(publication('a', { version: 3 }));
    await settle();
    expect(toasts()).toEqual([['success', '« Titre a » publié.', REBUILD]]);
    expect(focused()).toBe('Voir la page');
    expect(document.activeElement?.getAttribute('href')).toBe('/fr/articles/a');
  });

  it('reads the article again when it changed before the publication', async (): Promise<void> => {
    const { backend, root, settle } = await preview(draft);
    button(root(), 'Publier').click();
    backend.expectOne(`${API}/a/publish`).flush({ code: 'content.version-mismatch' }, MISMATCH);
    await settle();
    backend.expectOne(`${API}/a`).flush(publication('a', { version: 9 }));
    answerPreview(backend, 'fr', 'Titre changé');
    await settle();
    expect(toasts()).toEqual([
      ['warning', 'L’article a été modifié entre-temps : l’aperçu a été rechargé.'],
    ]);
    expect(plain(root().querySelector('h1')?.textContent)).toBe('Titre changé');
  });

  it('keeps the focus on the page after a refused publication', async (): Promise<void> => {
    const { backend, root, settle } = await preview(draft);
    const publish = async (): Promise<TestRequest> => {
      button(root(), 'Publier').click();
      await settle();
      dropFocus();
      return backend.expectOne(`${API}/a/publish`);
    };
    (await publish()).flush(null, { status: 503, statusText: 'Service Unavailable' });
    await settle();
    expect(focused()).toBe('Publier');
    (await publish()).flush({ code: 'content.version-mismatch' }, MISMATCH);
    await settle();
    backend.expectOne(`${API}/a`).flush(draft);
    answerPreview(backend, 'fr', 'Titre a');
    await settle();
    expect(focused()).toBe('Publier');
    (await publish()).flush(null, { status: 404, statusText: 'Not Found' });
    await settle();
    for (const url of [`${API}/a`, `${API}/a/preview?locale=fr`])
      backend.expectOne(url).flush(null, { status: 404, statusText: 'Not Found' });
    await settle();
    expect(focused()).toBe('Tous les articles');
  });

  it('tells an article that is gone from a read that failed, which it offers to repeat', async (): Promise<void> => {
    const { backend, root, settle } = await open('/admin/articles/a/preview');
    backend.expectOne(`${API}/a`).flush(null, { status: 503, statusText: 'Service Unavailable' });
    answerPreview(backend, 'fr', 'Titre a');
    await settle();
    expect(plain(root().querySelector('[role="alert"]')?.textContent)).toContain(
      'Impossible de charger l’aperçu',
    );
    button(root(), 'Réessayer').focus();
    button(root(), 'Réessayer').click();
    backend.expectOne(`${API}/a`).flush(null, { status: 503, statusText: 'Service Unavailable' });
    answerPreview(backend, 'fr', 'Titre a');
    await settle();
    expect(focused()).toBe('Réessayer');
    button(root(), 'Réessayer').click();
    backend.expectOne(`${API}/a`).flush(null, { status: 404, statusText: 'Not Found' });
    backend
      .expectOne(`${API}/a/preview?locale=fr`)
      .flush(null, { status: 404, statusText: 'Not Found' });
    await settle();
    expect(plain(root().querySelector('[data-slot="empty-title"]')?.textContent)).toBe(
      'Article introuvable',
    );
    expect(focused()).toBe('Tous les articles');
    expect(root().querySelector('ui-page-header a')?.getAttribute('href')).toBe('/admin/articles');
  });
});

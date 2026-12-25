import type { Mock } from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { LOCALE_ID, type Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type {
  AdminProject,
  AdminSkillGroup,
  AdminSkills,
} from '@vfortin/content-web-data-access/admin';
import { ConfirmDialogService, ToastService } from '@vfortin/ui';
import { ADMIN_SKILLS_ROUTES } from '@internal/content-web-feature-admin/lib/admin-skills.routes';
import { SKILL_SITE_GROUPS } from '@internal/content-web-feature-admin/lib/constants/skill-site-groups.constants';

/**
 * Constant URL
 *
 * @description
 * Endpoint of the groups.
 *
 * @type {string}
 */
const URL: string = '/api/content/admin/skills';

/**
 * Constant PUBLICATIONS_URL
 *
 * @description
 * Endpoint of the publications, read to know the groups that the site draws by itself.
 *
 * @type {string}
 */
const PUBLICATIONS_URL: string = '/api/content/admin/articles';

/**
 * Constant INTERFACES
 *
 * @description
 * First stored group.
 *
 * @type {AdminSkillGroup}
 */
const INTERFACES: AdminSkillGroup = {
  id: 'interfaces',
  domain: { fr: 'Interfaces', en: 'Interfaces' },
  usage: { fr: 'Des écrans.', en: 'Screens.' },
  techs: ['angular', 'typescript'],
};

/**
 * Constant SERVICES
 *
 * @description
 * Second stored group.
 *
 * @type {AdminSkillGroup}
 */
const SERVICES: AdminSkillGroup = {
  id: 'services',
  domain: { fr: 'Services', en: 'Services' },
  usage: { fr: 'Des API.', en: 'APIs.' },
  techs: ['nestjs'],
};

/**
 * Constant STORED
 *
 * @description
 * Groups as the API answers them.
 *
 * @type {AdminSkills}
 */
const STORED: AdminSkills = { groups: [INTERFACES, SERVICES], version: 2 };

/**
 * Constant NOTHING
 *
 * @description
 * Answer of the API before the owner stores a group.
 *
 * @type {AdminSkills}
 */
const NOTHING: AdminSkills = { groups: [], version: 1 };

/**
 * Function publication
 *
 * @description
 * Builds a publication of the administration that carries technologies.
 *
 * @param {string[]} techs - Technologies.
 * @param {AdminProject['status']} status - Publication state.
 *
 * @returns {AdminProject} The publication.
 */
const publication = (
  techs: string[],
  status: AdminProject['status'] = 'published',
): AdminProject => ({
  id: techs.join('-'),
  slug: techs.join('-'),
  status,
  version: 1,
  position: 0,
  title: { fr: 'Atlas' },
  summary: { fr: 'Résumé' },
  lead: { fr: '' },
  period: { start: { year: 2026, month: null }, end: null },
  client: { fr: '' },
  role: { fr: '' },
  place: { fr: '' },
  siteUrl: null,
  techs,
  featured: false,
  article: { fr: { type: 'doc', content: [] }, en: null },
  cover: null,
  seo: { title: {}, description: {}, keywords: { fr: [], en: [] } },
  media: [],
  missing: [],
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
  readonly root: () => HTMLElement;
  readonly settle: () => Promise<void>;
}

/**
 * Function open
 *
 * @description
 * Mounts the route as the shell does (`/admin/skills`) and answers the read, or fails it with a 500 when `stored` is
 * `'error'`.
 *
 * @param {AdminSkills | 'error'} stored - Groups the API answers, or `'error'`.
 * @param {Provider[]} providers - Services replaced for the test.
 *
 * @returns {Promise<Opened>} Harness.
 */
async function open(stored: AdminSkills | 'error', providers: Provider[] = []): Promise<Opened> {
  TestBed.configureTestingModule({
    providers: [
      { provide: LOCALE_ID, useValue: 'fr' },
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([
        { path: 'admin/skills', children: ADMIN_SKILLS_ROUTES },
        { path: 'admin/faq', children: [] },
      ]),
      ...providers,
    ],
  });
  const backend: HttpTestingController =
    TestBed.inject<HttpTestingController>(HttpTestingController);
  const harness: RouterTestingHarness = await RouterTestingHarness.create();
  await harness.navigateByUrl('/admin/skills');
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
 * Function names
 *
 * @description
 * Names of the groups, in their order.
 *
 * @param {HTMLElement} root - Page.
 *
 * @returns {(string | undefined)[]} Names.
 */
const names = (root: HTMLElement): (string | undefined)[] =>
  [...root.querySelectorAll('li [data-slot="collapsible-trigger"]')].map(
    (row: Element): string | undefined => row.textContent?.trim(),
  );

/**
 * Function button
 *
 * @description
 * Button by its text.
 *
 * @param {ParentNode} root - Where to look.
 * @param {string} label - Text of the button.
 *
 * @returns {HTMLButtonElement} The button.
 */
function button(root: ParentNode, label: string): HTMLButtonElement {
  const found: HTMLButtonElement | undefined = [
    ...root.querySelectorAll<HTMLButtonElement>('button'),
  ].find((candidate: HTMLButtonElement): boolean => candidate.textContent?.trim() === label);
  if (!found) throw new Error(`${label} missing`);
  return found;
}

/**
 * Function rename
 *
 * @description
 * Types the French name of the first group.
 *
 * @param {Opened} opened - Harness.
 * @param {string} value - Name.
 *
 * @returns {Promise<void>} Completion.
 */
async function rename(opened: Opened, value: string): Promise<void> {
  const field: HTMLInputElement | null = opened.root().querySelector('input[id$="-domain-fr"]');
  if (!field) throw new Error('name missing');
  field.value = value;
  field.dispatchEvent(new Event('input'));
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
 * Function toasts
 *
 * @description
 * Kind and title of the notices shown.
 *
 * @returns {string[][]} Notices.
 */
const toasts = (): string[][] =>
  TestBed.inject<ToastService>(ToastService)
    .toasts()
    .map(({ type, message }): string[] => [type, message]);

describe('ADMIN_SKILLS_ROUTES', (): void => {
  afterEach((): void => {
    TestBed.inject<HttpTestingController>(HttpTestingController).verify();
  });

  it('shows the stored groups, folded, with nothing to save', async (): Promise<void> => {
    const opened: Opened = await open(STORED);
    const root: HTMLElement = opened.root();
    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Ce que je fais');
    expect(root.querySelector('[data-slot="page-header-meta"]')?.textContent?.trim()).toBe(
      'Version 2',
    );
    expect(names(root)).toEqual(['Interfaces', 'Services']);
    expect(
      root.querySelector('[aria-expanded="true"][data-slot="collapsible-trigger"]'),
    ).toBeNull();
    expect(saveStatus(root)).toBe('');
    // The title of the section belongs to another page.
    expect(root.querySelector('#edit-skills-groups ~ p a')?.getAttribute('href')).toBe(
      '/admin/site',
    );
  });

  it('saves a change with If-Match, the groups named by their identifiers', async (): Promise<void> => {
    const opened: Opened = await open(STORED);
    await rename(opened, ' Interfaces web ');
    expect(saveStatus(opened.root())).toBe('Modifications non enregistrées');
    await submit(opened);
    const put: TestRequest = opened.backend.expectOne({ method: 'PUT', url: URL });
    expect(put.request.headers.get('if-match')).toBe('"2"');
    const renamed: AdminSkillGroup = {
      ...INTERFACES,
      domain: { fr: 'Interfaces web', en: 'Interfaces' },
    };
    expect(put.request.body).toEqual({ groups: [renamed, SERVICES] });
    put.flush({ groups: [renamed, SERVICES], version: 3 });
    await opened.settle();
    expect(saveStatus(opened.root())).toBe('Enregistré');
    expect(opened.root().textContent).toContain('Version 3');
    expect(toasts()).toEqual([]);
  });

  it('shows the conflict of a stale version and reloads the groups', async (): Promise<void> => {
    const opened: Opened = await open(STORED);
    await rename(opened, 'Interfaces web');
    await submit(opened);
    opened.backend
      .expectOne({ method: 'PUT', url: URL })
      .flush(
        { code: 'content.version-mismatch', title: 'Stale' },
        { status: 412, statusText: 'Precondition Failed' },
      );
    await opened.settle();
    expect(opened.root().textContent).toContain(
      'Les groupes ont été modifiés ailleurs depuis leur ouverture.',
    );
    expect(names(opened.root())).toEqual(['Interfaces web', 'Services']);
    expect(toasts()).toEqual([]);
    button(opened.root(), 'Recharger').click();
    await opened.settle();
    opened.backend
      .expectOne({ method: 'GET', url: URL })
      .flush({ groups: [SERVICES, INTERFACES], version: 5 });
    await opened.settle();
    expect(opened.root().textContent).not.toContain('modifiés ailleurs');
    expect(names(opened.root())).toEqual(['Services', 'Interfaces']);
    expect(saveStatus(opened.root())).toBe('');
  });

  it('opens the group that the service refused, on the refused field', async (): Promise<void> => {
    const opened: Opened = await open(STORED);
    await rename(opened, 'Interfaces web');
    await submit(opened);
    opened.backend.expectOne({ method: 'PUT', url: URL }).flush(
      {
        code: 'content.invalid-value',
        errors: [{ field: 'groups.1.usage.en', message: 'Texte refusé.' }],
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await opened.settle();
    expect(document.activeElement?.id).toMatch(/-usage-en$/);
    expect(
      document.activeElement
        ?.closest('li')
        ?.querySelector('[data-slot="collapsible-trigger"]')
        ?.getAttribute('aria-expanded'),
    ).toBe('true');
    expect(opened.root().textContent).toContain('Texte refusé.');
    expect(saveStatus(opened.root())).toBe('Modifications non enregistrées');
    expect(toasts()[0]?.[0]).toBe('error');
  });

  it('starts from the groups that the site draws from the published projects', async (): Promise<void> => {
    const opened: Opened = await open(NOTHING);
    expect(opened.root().textContent).toContain('Aucun groupe');
    button(opened.root(), 'Reprendre les groupes actuels').click();
    await opened.settle();
    const publications: AdminProject[] = [
      publication(['angular', 'nestjs']),
      publication(['flutter'], 'draft'),
    ];
    opened.backend
      .expectOne(PUBLICATIONS_URL)
      .flush({ member: publications, totalItems: publications.length });
    await opened.settle();
    // Nothing is saved yet: the owner reads the groups first.
    expect(names(opened.root())).toEqual(['Interfaces web', 'API et bases de données']);
    expect(saveStatus(opened.root())).toBe('Modifications non enregistrées');
    await submit(opened);
    const put: TestRequest = opened.backend.expectOne({ method: 'PUT', url: URL });
    expect(put.request.body).toEqual({
      groups: [
        { ...SKILL_SITE_GROUPS['interface'], techs: ['angular'] },
        { ...SKILL_SITE_GROUPS['services'], techs: ['nestjs'] },
      ],
    });
    put.flush({ groups: [INTERFACES, SERVICES], version: 2 });
    await opened.settle();
    expect(saveStatus(opened.root())).toBe('Enregistré');
  });

  it('says why it cannot start from the groups of the site', async (): Promise<void> => {
    const opened: Opened = await open(NOTHING);
    const take = async (): Promise<TestRequest> => {
      button(opened.root(), 'Reprendre les groupes actuels').click();
      await opened.settle();
      return opened.backend.expectOne(PUBLICATIONS_URL);
    };
    (await take()).flush({ code: 'internal' }, { status: 500, statusText: 'Server Error' });
    await opened.settle();
    expect(toasts()).toEqual([['error', 'Impossible de lire les projets publiés']]);
    (await take()).flush({ member: [publication([])], totalItems: 1 });
    await opened.settle();
    expect(toasts()).toContainEqual(['info', 'Aucun projet publié ne cite de technologie']);
    expect(opened.root().textContent).toContain('Aucun groupe');
    expect(saveStatus(opened.root())).toBe('');
    const late: TestRequest = await take();
    await TestBed.inject<Router>(Router).navigateByUrl('/admin/faq');
    late.flush({ member: [publication(['angular'])], totalItems: 1 });
    await opened.settle();
    expect(toasts()).toHaveLength(2);
  });

  it('asks before leaving with changes', async (): Promise<void> => {
    const confirm: Mock<() => Promise<boolean>> = vi
      .fn<() => Promise<boolean>>()
      .mockResolvedValueOnce(false)
      .mockResolvedValue(true);
    const opened: Opened = await open(STORED, [
      { provide: ConfirmDialogService, useValue: { confirm } },
    ]);
    const router: Router = TestBed.inject<Router>(Router);
    await rename(opened, 'Interfaces web');
    expect(await router.navigateByUrl('/admin/faq')).toBe(false);
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Quitter sans enregistrer\u00a0?' }),
    );
    await opened.settle();
    expect(names(opened.root())).toEqual(['Interfaces web', 'Services']);
    expect(await router.navigateByUrl('/admin/faq')).toBe(true);
  });

  it('offers to retry a failed read', async (): Promise<void> => {
    const opened: Opened = await open('error');
    expect(opened.root().textContent).toContain('Impossible de charger les groupes');
    button(opened.root(), 'Réessayer').click();
    await opened.settle();
    opened.backend.expectOne({ method: 'GET', url: URL }).flush(STORED);
    await opened.settle();
    expect(names(opened.root())).toEqual(['Interfaces', 'Services']);
  });

  it('guards unsaved changes on unload and saves them with Ctrl+S', async (): Promise<void> => {
    const opened: Opened = await open(STORED);
    const clean: Event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
    await rename(opened, 'Interfaces web');
    const dirty: Event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true }));
    await opened.settle();
    opened.backend.expectOne({ method: 'PUT', url: URL }).flush({ ...STORED, version: 3 });
    await opened.settle();
  });
});

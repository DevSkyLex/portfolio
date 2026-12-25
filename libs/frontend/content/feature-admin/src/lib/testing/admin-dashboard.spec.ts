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
import type { SeoDashboard } from '@vfortin/content-web-data-access/admin';
import { ToastService } from '@vfortin/ui';
import { ADMIN_DASHBOARD_ROUTES } from '@internal/content-web-feature-admin/lib/admin-dashboard.routes';

/**
 * Constant URL
 *
 * @description
 * Dashboard endpoint of the API.
 *
 * @type {string}
 */
const URL: string = '/api/content/admin/seo/dashboard';

/**
 * Constant AUDIT
 *
 * @description
 * Audit of one published project with an error and a warning.
 */
const AUDIT: SeoDashboard['audit'] = {
  generatedAt: '2026-11-04T10:00:00.000Z',
  projects: [
    {
      id: 'p1',
      slug: 'library-trails',
      title: 'Library Trails',
      pages: {
        fr: {
          path: '/articles/library-trails',
          title: 'Library Trails — Valentin Fortin',
          description: 'Résumé',
          keywords: ['angular'],
          keywordsSource: 'techs',
        },
        en: {
          path: '/en/articles/library-trails',
          title: 'Library Trails — Valentin Fortin',
          description: 'Summary',
          keywords: ['angular'],
          keywordsSource: 'techs',
        },
      },
      issues: [
        {
          code: 'search-title-too-short',
          severity: 'warning',
          locale: 'fr',
          length: 23,
          limit: 30,
        },
        { code: 'cover-alt-missing', severity: 'error', locale: 'en' },
      ],
    },
  ],
  sitemap: { pages: 5, urls: 10 },
  totals: { published: 1, drafts: 2, issues: { error: 1, warning: 1, info: 0 } },
};

/**
 * Function unconfigured
 *
 * @description
 * Dashboard of a window without any Google setting, as the local stack answers it.
 *
 * @param {SeoDashboard['range']} range - Window.
 *
 * @returns {SeoDashboard} Dashboard.
 */
const unconfigured = (range: SeoDashboard['range'] = '28d'): SeoDashboard => ({
  range,
  demo: false,
  refresh: { running: false, startedAt: null, finishedAt: null, nextAllowedAt: null },
  searchConsole: {
    status: 'not-configured',
    fetchedAt: null,
    missing: ['SEO_GOOGLE_CREDENTIALS_PATH', 'SEO_SEARCH_CONSOLE_PROPERTY'],
  },
  analytics: { status: 'not-configured', fetchedAt: null, missing: ['SEO_GA4_PROPERTY_ID'] },
  webVitals: { status: 'pending', fetchedAt: null },
  audit: AUDIT,
});

/**
 * Function reported
 *
 * @description
 * Dashboard with a Search Console report, a GA4 failure kept beside its last report and the Web
 * Vitals of one URL.
 *
 * @returns {SeoDashboard} Dashboard.
 */
const reported = (): SeoDashboard => ({
  ...unconfigured(),
  searchConsole: {
    status: 'ok',
    fetchedAt: '2026-11-04T05:30:00.000Z',
    data: {
      window: {
        range: '28d',
        current: { start: '2026-10-05', end: '2026-11-01' },
        previous: { start: '2026-09-07', end: '2026-10-04' },
      },
      totals: { clicks: 120, impressions: 4000, ctr: 0.03, position: 8.4 },
      previous: { clicks: 100, impressions: 5000, ctr: 0.02, position: 9.6 },
      daily: [
        { date: '2026-10-31', clicks: 4, impressions: 150, ctr: 0.026, position: 8 },
        { date: '2026-11-01', clicks: 6, impressions: 160, ctr: 0.037, position: 7.5 },
      ],
      queries: [
        { key: 'morgan exemple', clicks: 80, impressions: 300, ctr: 0.27, position: 1.2 },
        { key: 'portfolio angular', clicks: 2, impressions: 900, ctr: 0.002, position: 0 },
      ],
      pages: [
        {
          key: 'https://valentin-fortin.pro/articles/library-trails',
          clicks: 40,
          impressions: 1000,
          ctr: 0.04,
          position: 6,
        },
      ],
      devices: [
        { key: 'MOBILE', clicks: 30, impressions: 1000, ctr: 0.03, position: 9 },
        { key: 'DESKTOP', clicks: 90, impressions: 3000, ctr: 0.03, position: 8 },
      ],
    },
  },
  analytics: {
    status: 'error',
    fetchedAt: '2026-11-03T05:30:00.000Z',
    attemptedAt: '2026-11-04T05:30:00.000Z',
    error: { code: 'permission-denied', message: 'The service account cannot read the property.' },
    data: {
      window: {
        range: '28d',
        current: { start: '2026-10-07', end: '2026-11-03' },
        previous: { start: '2026-09-09', end: '2026-10-06' },
      },
      totals: {
        activeUsers: 50,
        sessions: 80,
        views: 200,
        engagementRate: 0.6,
        averageEngagementSeconds: 83,
      },
      previous: {
        activeUsers: 40,
        sessions: 80,
        views: 150,
        engagementRate: 0.5,
        averageEngagementSeconds: 60,
      },
      daily: [{ date: '2026-11-03', activeUsers: 3, sessions: 4, views: 9 }],
      pages: [{ path: '/', views: 120, activeUsers: 40 }],
      channels: [
        { key: 'Direct', sessions: 20, activeUsers: 15 },
        { key: 'Organic Search', sessions: 60, activeUsers: 35 },
      ],
      countries: [{ key: 'France', sessions: 70, activeUsers: 45 }],
    },
  },
  webVitals: {
    status: 'ok',
    fetchedAt: '2026-11-04T05:30:00.000Z',
    data: {
      rows: [
        {
          url: 'https://valentin-fortin.pro/',
          strategy: 'mobile',
          measure: {
            field: {
              scope: 'origin',
              lcp: { p75: 2430, category: 'good' },
              inp: { p75: 260, category: 'needs-improvement' },
              cls: null,
            },
            lab: { performanceScore: 42, lcpMs: 3100, cls: 0.01, tbtMs: 300 },
          },
          error: null,
        },
      ],
    },
  },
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
 * Harness of the opened dashboard.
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
 * Mounts the route as the shell does (`/admin/dashboard`) and opens a URL in the French build.
 *
 * @param {string} url - URL to open.
 *
 * @returns {Promise<Opened>} Harness.
 */
async function open(url: string = '/admin/dashboard'): Promise<Opened> {
  TestBed.configureTestingModule({
    providers: [
      { provide: LOCALE_ID, useValue: 'fr' },
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([
        { path: 'admin/dashboard', children: ADMIN_DASHBOARD_ROUTES },
        { path: 'admin/articles/:id', children: [] },
      ]),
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
 * Function text
 *
 * @description
 * Text of an element with its whitespace collapsed and no-break spaces made plain.
 *
 * @param {Element | null | undefined} element - Element.
 *
 * @returns {string} Text.
 */
const text = (element: Element | null | undefined): string =>
  (element?.textContent ?? '').replace(/[\s\u2009\u202f\u00a0]+/g, ' ').trim();

/**
 * Function cells
 *
 * @description
 * Texts of a table row's cells, without the empty spacer cell hidden from assistive technologies.
 *
 * @param {HTMLTableRowElement | null | undefined} row - Row.
 *
 * @returns {string[]} Cell texts.
 */
const cells = (row: HTMLTableRowElement | null | undefined): string[] =>
  [...(row?.cells ?? [])]
    .filter((cell: HTMLTableCellElement): boolean => cell.getAttribute('aria-hidden') !== 'true')
    .map(text);

/**
 * Function panel
 *
 * @description
 * Tab panel shown, the only one not hidden.
 *
 * @param {HTMLElement} root - Page.
 *
 * @returns {HTMLElement | null} Panel.
 */
const panel = (root: HTMLElement): HTMLElement | null =>
  root.querySelector<HTMLElement>('[role="tabpanel"]:not([hidden])');

/**
 * Function trigger
 *
 * @description
 * Tab trigger whose text starts with the name.
 *
 * @param {HTMLElement} root - Page.
 * @param {string} name - Tab name.
 *
 * @returns {HTMLButtonElement | undefined} Trigger.
 */
const trigger = (root: HTMLElement, name: string): HTMLButtonElement | undefined =>
  [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
    (candidate: HTMLButtonElement): boolean => text(candidate).startsWith(name),
  );

/**
 * Function show
 *
 * @description
 * Selects a tab by its name and returns its panel once rendered.
 *
 * @param {Opened} opened - Harness.
 * @param {string} name - Tab name.
 *
 * @returns {Promise<HTMLElement | null>} Panel.
 */
async function show(opened: Opened, name: string): Promise<HTMLElement | null> {
  trigger(opened.root(), name)?.click();
  await opened.settle();
  return panel(opened.root());
}

/**
 * Function headerButton
 *
 * @description
 * Button of the page header's actions whose text satisfies a predicate.
 *
 * @param {HTMLElement} root - Page.
 * @param {(label: string) => boolean} matches - Text predicate.
 *
 * @returns {HTMLButtonElement | undefined} Button.
 */
const headerButton = (
  root: HTMLElement,
  matches: (label: string) => boolean,
): HTMLButtonElement | undefined =>
  [...root.querySelectorAll<HTMLButtonElement>('[data-slot="page-header"] button')].find(
    (candidate: HTMLButtonElement): boolean => matches(text(candidate)),
  );

/**
 * Function spoken
 *
 * @description
 * Text of an element as assistive technologies read it, without its hidden parts.
 *
 * @param {Element | null | undefined} element - Element.
 *
 * @returns {string} Text.
 */
const spoken = (element: Element | null | undefined): string => {
  const copy: Element | undefined = element?.cloneNode(true) as Element | undefined;
  copy
    ?.querySelectorAll('[aria-hidden="true"]')
    .forEach((hidden: Element): void => hidden.remove());
  return text(copy);
};

/**
 * Function measure
 *
 * @description
 * Selectable figure of the overview by its name.
 *
 * @param {HTMLElement} root - Page.
 * @param {string} name - Name of the figure.
 *
 * @returns {HTMLButtonElement | undefined} Button.
 */
const measure = (root: HTMLElement, name: string): HTMLButtonElement | undefined =>
  [...root.querySelectorAll<HTMLButtonElement>('[aria-label="Chiffre du graphique"] button')].find(
    (button: HTMLButtonElement): boolean => text(button).startsWith(name),
  );

/**
 * Function card
 *
 * @description
 * Card of the overview by the id of its title.
 *
 * @param {HTMLElement} root - Page.
 * @param {string} id - Id of the title.
 *
 * @returns {HTMLElement | null} Card.
 */
const card = (root: HTMLElement, id: string): HTMLElement | null =>
  root.querySelector<HTMLElement>(`section[aria-labelledby="${id}"]`);

describe('ADMIN_DASHBOARD_ROUTES', (): void => {
  afterEach((): void => {
    TestBed.inject<HttpTestingController>(HttpTestingController).verify();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('keeps every report tab linked to its panel while the initial request loads, fails and retries', async (): Promise<void> => {
    const opened: Opened = await open();
    const { backend, root, settle } = opened;
    const request: TestRequest = backend.expectOne(`${URL}?range=28d`);
    const linkedPanels = (): HTMLElement[] => {
      const tabs: HTMLButtonElement[] = [
        ...root().querySelectorAll<HTMLButtonElement>('[role="tab"]'),
      ];
      const panels: HTMLElement[] = [...root().querySelectorAll<HTMLElement>('[role="tabpanel"]')];
      expect(tabs).toHaveLength(5);
      expect(panels).toHaveLength(5);
      for (const tab of tabs) {
        const controlled: HTMLElement | undefined = panels.find(
          (entry: HTMLElement): boolean => entry.id === tab.getAttribute('aria-controls'),
        );
        expect(controlled).toBeDefined();
        expect(controlled?.getAttribute('aria-labelledby')).toBe(tab.id);
        expect(controlled?.hidden).toBe(tab.getAttribute('aria-selected') !== 'true');
      }
      return panels;
    };

    const panels: HTMLElement[] = linkedPanels();
    expect(text(panel(root())?.querySelector('[role="status"]'))).toContain(
      'Chargement du tableau de bord',
    );
    await show(opened, 'Audience');
    expect(linkedPanels()).toEqual(panels);
    expect(text(panel(root())?.querySelector('[role="status"]'))).toContain(
      'Chargement du tableau de bord',
    );

    request.flush(null, { status: 503, statusText: 'Service Unavailable' });
    await settle();
    expect(linkedPanels()).toEqual(panels);
    expect(text(root())).toContain('Impossible de charger le tableau de bord');
    expect(root().querySelector('[role="status"]')).toBeNull();

    const retry: HTMLButtonElement | undefined = [
      ...root().querySelectorAll<HTMLButtonElement>('button'),
    ].find((button: HTMLButtonElement): boolean => text(button) === 'Réessayer');
    expect(retry).toBeDefined();
    retry?.click();
    await settle();
    expect(linkedPanels()).toEqual(panels);
    backend.expectOne(`${URL}?range=28d`).flush(unconfigured());
    await settle();
    expect(linkedPanels()).toEqual(panels);
    expect(text(panel(root())?.querySelector('[data-slot="empty-title"]'))).toBe(
      'Google Analytics n’est pas configuré',
    );
  });

  it('holds the room of the tab opened while it loads', async (): Promise<void> => {
    const opened: Opened = await open('/admin/dashboard?onglet=audit');
    const { backend, root, settle } = opened;
    const tiles = (): number[] =>
      [...root().querySelectorAll('[data-slot="tile"]')].map(
        (tile: Element): number => tile.querySelectorAll('[data-slot="skeleton"]').length,
      );
    // A heading of two lines and six figures of two, then two reports.
    expect(tiles()).toEqual([14, 2, 2]);
    await show(opened, 'Audience');
    // A heading, five figures and their curve, then three reports.
    expect(tiles()).toEqual([13, 2, 2, 2]);
    backend.expectOne(`${URL}?range=28d`).flush(unconfigured());
    await settle();
    expect(root().querySelector('[data-slot="skeleton"]')).toBeNull();
  });

  it('names the sources to configure, the first collection to come and the audit findings, one tab each', async (): Promise<void> => {
    const opened: Opened = await open('/admin/dashboard?onglet=search-console');
    const { backend, root, settle } = opened;
    expect(root().querySelector('[role="status"]')?.textContent).toContain(
      'Chargement du tableau de bord',
    );
    backend.expectOne(`${URL}?range=28d`).flush(unconfigured());
    await settle();
    expect(text(root().querySelector('h1'))).toBe('Tableau de bord');
    expect(text(root().querySelector('[data-slot="page-header-meta"]'))).toBe('Aucune collecte');
    // The tabs sit in the page header, the overview first.
    const list: Element | null = root().querySelector('ui-page-header [role="tablist"]');
    expect(list?.getAttribute('aria-label')).toBe('Rapports');
    expect([...(list?.querySelectorAll('[role="tab"]') ?? [])].map(text)).toEqual([
      'Vue d’ensemble',
      'Search Console',
      'Audience',
      'Core Web Vitals',
      'Audit SEO',
    ]);
    expect(trigger(root(), 'Search Console')?.getAttribute('aria-selected')).toBe('true');
    expect(root().querySelectorAll('[role="tabpanel"]')).toHaveLength(5);

    const search: HTMLElement | null = panel(root());
    expect(text(search?.querySelector('[data-slot="empty-title"]'))).toBe(
      'Search Console n’est pas configuré',
    );
    expect(text(search?.querySelector('[data-slot="empty-description"]'))).toContain(
      'docs/operations/deployment.md, section « SEO dashboard and audience measurement »',
    );
    expect([...(search?.querySelectorAll('code') ?? [])].map(text)).toEqual([
      'SEO_GOOGLE_CREDENTIALS_PATH',
      'SEO_SEARCH_CONSOLE_PROPERTY',
    ]);
    // Nothing else is on screen: the message fills the tab, without a tile around it.
    expect(search?.querySelector('[data-slot="empty"]')?.getAttribute('data-layout')).toBe('fill');
    expect(search?.querySelector('[data-slot="tile"]')).toBeNull();
    expect(
      text((await show(opened, 'Core Web Vitals'))?.querySelector('[data-slot="empty-title"]')),
    ).toBe('Aucune collecte pour l’instant');
    // A tab is kept in the address, the history entry replaced.
    expect(TestBed.inject<Router>(Router).url).toBe('/admin/dashboard?onglet=vitals');

    const audit: HTMLElement | null = await show(opened, 'Audit SEO');
    expect([...(audit?.querySelectorAll('content-seo-section-header h2') ?? [])].map(text)).toEqual(
      ['Synthèse de l’audit', 'Problèmes relevés'],
    );
    // The totals of the audit, on the tile that opens the tab, without a period compared.
    expect(text(audit?.querySelector('content-seo-figure-list'))).toBe(
      'Erreurs 1 Avertissements 1 Infos 0 Articles publiés 1 Brouillons 2 URL du sitemap 10',
    );
    // Findings by project, split by severity, and by kind.
    const projects: Element | null | undefined = audit?.querySelector('ui-stacked-bars');
    expect(
      [...(projects?.querySelectorAll('[data-slot="chart-legend"] li') ?? [])].map(text),
    ).toEqual(['Erreur', 'Avertissement', 'Info']);
    expect(
      [...(projects?.querySelectorAll('table tbody tr') ?? [])].map((row: Element) =>
        [...row.children].map(text),
      ),
    ).toEqual([['Library Trails', '1', '1', '0', '2']]);
    expect([...(audit?.querySelectorAll('ui-bar-list li') ?? [])].map(text)).toEqual([
      'Titre de recherche trop court1',
      'Couverture sans texte alternatif1',
    ]);
    const rows: HTMLTableRowElement[] = [
      ...(audit?.querySelectorAll<HTMLTableRowElement>('ui-data-table tbody tr') ?? []),
    ];
    // The most serious first.
    expect(rows.map(cells)).toEqual([
      ['Erreur', 'Library Trails', 'English', 'Couverture sans texte alternatif.'],
      [
        'Avertissement',
        'Library Trails',
        'Français',
        'Titre de recherche trop court : 23 caractères, 30 au minimum.',
      ],
    ]);
    expect(rows[0]?.querySelector('a')?.getAttribute('href')).toBe('/admin/articles/p1');
    // A status icon in the ink of its meaning, its word as a tooltip and as hidden text.
    const severity: Element | null | undefined = rows[0]?.querySelector(
      '[data-slot="status-icon"]',
    );
    expect(severity?.className).toContain('text-danger-ink');
    expect(severity?.getAttribute('data-slot')).toBe('status-icon');
    expect(severity?.querySelector('ng-icon')?.getAttribute('aria-hidden')).toBe('true');
    // The severity reads as a visible label beside its icon.
    expect(text(severity?.nextElementSibling)).toBe('Erreur');
    expect(rows[0]?.querySelector('[data-slot="badge"]')).toBeNull();
  });

  it('shows each report on tiles: its figures and curve, its charts, its unframed tables', async (): Promise<void> => {
    const opened: Opened = await open('/admin/dashboard?onglet=search-console');
    const { backend, root, settle } = opened;
    backend.expectOne(`${URL}?range=28d`).flush(reported());
    await settle();
    // The most recent of the three collections, written once.
    expect(spoken(root().querySelector('[data-slot="page-header-meta"]'))).toMatch(
      /^Collecte du 4 nov\. à \d{2}:\d{2}$/,
    );
    // The failed audience collection is flagged on its tab.
    expect(text(trigger(root(), 'Audience'))).toBe('Audience (dernière collecte en échec)');

    const search: HTMLElement | null = panel(root());
    // Each major section opens on its title and one line on what it shows.
    const sections = (tab: HTMLElement | null): string[] =>
      [...(tab?.querySelectorAll('content-seo-section-header h2') ?? [])].map(text);
    expect(sections(search)).toEqual([
      'Performance dans Google',
      'Requêtes principales',
      'Pages principales',
    ]);
    // The figures and the clicks they open on share a tile; no tile holds another.
    const lead: Element | null | undefined = search?.querySelector('[data-slot="tile"]');
    expect(lead?.querySelector('content-seo-figure-list')).not.toBeNull();
    expect(lead?.querySelector('ui-column-chart')).not.toBeNull();
    expect(search?.querySelectorAll('[data-slot="tile"]')).toHaveLength(8);
    expect(search?.querySelector('[data-slot="tile"] [data-slot="tile"]')).toBeNull();
    // Each tile of the group names its own report: the title of the group is only read.
    expect(search?.querySelector('#sc-reach')?.className).toBe('sr-only');
    expect(text(search?.querySelector('#sc-reach'))).toBe('Requêtes et appareils');
    expect(
      search?.querySelector('section[aria-labelledby="sc-queries"] content-seo-section-header p'),
    ).not.toBeNull();
    // Full-width tables: every column resizable, the widths shares of the frame (spread in the
    // browser; the test frame measures nothing, so the shares show as they are).
    const queries: Element | null | undefined = search?.querySelector(
      'section[aria-labelledby="sc-queries"] ui-data-table',
    );
    expect(queries?.querySelectorAll('[data-slot="data-table-resize-handle"]')).toHaveLength(5);
    expect(
      [...(queries?.querySelectorAll<HTMLElement>('col') ?? [])].map(
        (col: HTMLElement): string => col.style.width,
      ),
    ).toEqual(['200px', '80px', '112px', '80px', '96px']);
    // The key figures share the first tile and the period they are compared with is written once.
    const figures: string[] = [
      ...(search?.querySelectorAll('content-seo-figure-list li') ?? []),
    ].map(text);
    expect(figures).toEqual([
      'Clics 120 +20 % (favorable)',
      'Impressions 4 000 -20 % (défavorable)',
      'CTR 3 % +50 % (favorable)',
      // A lower average position is better.
      'Position moyenne 8,4 1,2 place gagnée (favorable)',
    ]);
    expect(
      text(
        search?.querySelector(
          'section[aria-labelledby="sc-performance"] content-seo-section-header p',
        ),
      ),
    ).toBe('Comparé au 7 sept. – 4 oct.');
    expect(text(search).split('Comparé au')).toHaveLength(2);
    expect(search?.querySelector('[data-slot="card"]')).toBeNull();
    // No window or collection strip above the figures: the page header dates the last collection.
    expect(text(search)).not.toContain('Collecté le');
    const plots: string[] = [...(search?.querySelectorAll('[role="group"]') ?? [])].map(
      (plot: Element): string => plot.getAttribute('aria-label') ?? '',
    );
    expect(plots).toEqual([
      'Clics par jour',
      'Impressions par jour',
      'CTR par jour',
      'Position moyenne par jour',
      'CTR selon la position, par requête',
    ]);
    const clicks: Element | null | undefined = search?.querySelector('ui-column-chart');
    expect(
      [...(clicks?.querySelectorAll('table tbody tr') ?? [])].map((row: Element) =>
        [...row.children].map(text),
      ),
    ).toEqual([
      ['31 oct.', '4'],
      ['1 nov.', '6'],
    ]);
    expect(search?.querySelector('ui-line-chart[invert]')).not.toBeNull();
    // Only the placed query: « portfolio angular » has no position.
    expect(
      [...(search?.querySelectorAll('ui-scatter-chart tbody tr') ?? [])].map((row: Element) =>
        [...row.children].map(text),
      ),
    ).toEqual([['morgan exemple', '1,2', '27 %']]);
    // Devices in their fixed order, desktop first, their clicks and impressions on one tile.
    expect(
      [
        ...(search?.querySelectorAll('section[aria-labelledby="sc-devices"] ui-bar-list') ?? []),
      ].map((list: Element) => [
        list.querySelector('ul')?.getAttribute('aria-label'),
        ...[...list.querySelectorAll('li')].map(text),
      ]),
    ).toEqual([
      ['Clics par appareil', 'Ordinateur90 · 75 %', 'Mobile30 · 25 %'],
      ['Impressions par appareil', 'Ordinateur3 000 · 75 %', 'Mobile1 000 · 25 %'],
    ]);
    const tables: HTMLTableElement[] = [
      ...(search?.querySelectorAll('ui-data-table table') ?? []),
    ] as HTMLTableElement[];
    expect([...(tables[0]?.tBodies[0]?.rows ?? [])].map(cells)).toEqual([
      ['morgan exemple', '80', '300', '27 %', '1,2'],
      ['portfolio angular', '2', '900', '0,2 %', '—'],
    ]);
    expect(text(tables[1]?.tBodies[0]?.rows[0]?.cells[0])).toBe('/articles/library-trails');

    const audience: HTMLElement | null = await show(opened, 'Audience');
    expect(sections(audience)).toEqual(['Fréquentation', 'Pages les plus vues']);
    expect(text(audience?.querySelector('h2.sr-only'))).toBe('Provenance des visites');
    expect(TestBed.inject<Router>(Router).url).toBe('/admin/dashboard?onglet=audience');
    const alert: Element | null | undefined = audience?.querySelector('[data-slot="alert"]');
    expect(alert?.getAttribute('data-variant')).toBe('warning');
    expect(text(alert)).toContain('Échec de la dernière collecte de Google Analytics');
    expect(text(alert)).toContain('Le compte de service n’a pas accès à la propriété.');
    expect(text(alert)).toContain(
      'permission-denied · The service account cannot read the property.',
    );
    expect(text(alert)).toContain('Tentative du 4 nov. 2026');
    expect(text(alert)).toContain('Données affichées du 3 nov. 2026');
    expect(text(audience?.querySelector('content-seo-figure-list'))).toContain(
      'Durée d’engagement moyenne 1 min 23 s',
    );
    // Three counts of one unit on one chart, a legend naming them.
    const daily: Element | null | undefined = audience?.querySelector('ui-line-chart');
    expect([...(daily?.querySelectorAll('[data-slot="chart-legend"] li') ?? [])].map(text)).toEqual(
      ['Visiteurs', 'Sessions', 'Pages vues'],
    );
    expect(
      [...(daily?.querySelectorAll('table tbody tr') ?? [])].map((row: Element) =>
        [...row.children].map(text),
      ),
    ).toEqual([['3 nov.', '3', '4', '9']]);
    // 3 November 2026 is a Tuesday: second row of the calendar.
    expect(
      [...(audience?.querySelectorAll('ui-heatmap tbody tr') ?? [])].map((row: Element) =>
        [...row.children].map(text),
      ),
    ).toEqual([['mardi 3 novembre', '4 sessions']]);
    expect(
      [...(audience?.querySelectorAll('ui-bar-list') ?? [])].map((list) =>
        list.querySelector('ul')?.getAttribute('aria-label'),
      ),
    ).toEqual(['Sessions par canal', 'Sessions par pays']);
    // Shares of the window's sessions, most first.
    expect(text(audience?.querySelector('ui-bar-list li'))).toBe('Organic Search60 · 75 %');

    const vitals: HTMLElement | null = await show(opened, 'Core Web Vitals');
    expect(sections(vitals)).toEqual(['Synthèse des performances', 'Mesures par page']);
    expect(text(vitals?.querySelector('section[aria-labelledby="cwv-pages"] p'))).toContain(
      '75e centile des visites réelles de Chrome',
    );
    expect(text(vitals?.querySelector('content-seo-figure-list'))).toBe(
      'Mesures 1 Mesures impossibles 0 Score labo médian, mobile 42 Score labo médian, ordinateur Aucun score',
    );
    // Counts of the current state: no period compared.
    expect(text(vitals)).not.toContain('Comparé au');
    expect(
      [...(vitals?.querySelectorAll('ui-stacked-bars tbody tr') ?? [])].map((row: Element) =>
        [...row.children].map(text),
      ),
    ).toEqual([
      ['LCP', '1 mesure', '0 mesure', '0 mesure', '1 mesure'],
      ['INP', '0 mesure', '1 mesure', '0 mesure', '1 mesure'],
      ['Score labo', '0 mesure', '0 mesure', '1 mesure', '1 mesure'],
    ]);
    expect(text(vitals?.querySelector('ui-dumbbell-chart li.grid'))).toBe(
      '/Mobile 42 Ordinateur —',
    );
    const row: HTMLTableRowElement | null | undefined =
      vitals?.querySelector('ui-data-table tbody tr');
    expect(cells(row)).toEqual([
      '/Données terrain de l’origine',
      'Mobile',
      '2,4 sBon',
      '260 msÀ améliorer',
      '—Non renseigné',
      '42Mauvais',
    ]);
    expect(
      [...(row?.querySelectorAll('[data-slot="status-icon"]') ?? [])].map(
        (icon: Element): string => icon.className,
      ),
    ).toEqual([
      expect.stringContaining('text-success-ink'),
      expect.stringContaining('text-warning-ink'),
      expect.stringContaining('text-danger-ink'),
    ]);
  });

  it('keeps the room of every chart and closes every table with an empty state when a window has no data', async (): Promise<void> => {
    const opened: Opened = await open('/admin/dashboard?onglet=search-console');
    const report: SeoDashboard = reported();
    const search: SeoDashboard['searchConsole'] = report.searchConsole;
    if (search.status !== 'ok') throw new Error('Search Console fixture expected.');
    opened.backend.expectOne(`${URL}?range=28d`).flush({
      ...report,
      searchConsole: {
        ...search,
        data: { ...search.data, daily: [], queries: [], pages: [], devices: [] },
      },
    });
    await opened.settle();
    const tab: HTMLElement | null = panel(opened.root());
    // Five charts and the two lists of devices, each a note on the empty surface instead of a missing block.
    const notes: Element[] = [...(tab?.querySelectorAll('p.bg-surface-hover') ?? [])];
    expect(notes).toHaveLength(7);
    expect(new Set(notes.map(text))).toEqual(new Set(['Aucune donnée à afficher.']));
    const empties: HTMLElement[] = [
      ...(tab?.querySelectorAll<HTMLElement>('[data-slot="data-table-empty"]') ?? []),
    ];
    expect(
      empties.map((empty: HTMLElement) => text(empty.querySelector('[data-slot="empty-title"]'))),
    ).toEqual(['Aucune requête sur la période', 'Aucune page sur la période']);
    // On the tile, without a frame of its own.
    const table: Element | null | undefined = empties[0]?.closest('ui-data-table');
    expect(table?.querySelector('.rounded-xl')).toBeNull();
    expect(table?.closest('[data-slot="tile"]')).not.toBeNull();
  });

  it('opens the tab named in ?onglet= and falls back to the first one on an unknown name', async (): Promise<void> => {
    const opened: Opened = await open('/admin/dashboard?onglet=audit');
    opened.backend.expectOne(`${URL}?range=28d`).flush(unconfigured());
    await opened.settle();
    expect(trigger(opened.root(), 'Audit SEO')?.getAttribute('aria-selected')).toBe('true');
    expect(panel(opened.root())?.querySelector('content-seo-audit-panel')).not.toBeNull();
    // Back to the first tab: the parameter goes.
    await show(opened, 'Vue d’ensemble');
    expect(TestBed.inject<Router>(Router).url).toBe('/admin/dashboard');
    await opened.harness.navigateByUrl('/admin/dashboard?onglet=nope');
    await opened.settle();
    expect(trigger(opened.root(), 'Vue d’ensemble')?.getAttribute('aria-selected')).toBe('true');
  });

  it('keeps the window in ?periode= and the previous figures dimmed while it loads', async (): Promise<void> => {
    const { backend, harness, root, settle } = await open();
    backend.expectOne(`${URL}?range=28d`).flush(reported());
    await settle();
    const seven: HTMLButtonElement | undefined = [
      ...root().querySelectorAll<HTMLButtonElement>('[aria-label="Période"] button'),
    ].find((button: HTMLButtonElement): boolean => spoken(button) === '7 jours');
    expect(seven?.getAttribute('aria-pressed')).toBe('false');
    seven?.click();
    await settle();
    expect(TestBed.inject<Router>(Router).url).toBe('/admin/dashboard?periode=7j');
    const request: TestRequest = backend.expectOne(`${URL}?range=7d`);
    expect(root().querySelector('ui-area-chart')?.hasAttribute('data-stale')).toBe(true);
    expect(root().querySelector('content-seo-kpi-tile')?.hasAttribute('data-stale')).toBe(true);
    request.flush(unconfigured('7d'));
    await settle();
    expect(seven?.getAttribute('aria-pressed')).toBe('true');
    // Back to the default window: no parameter, one read.
    await harness.navigateByUrl('/admin/dashboard');
    await settle();
    backend.expectOne(`${URL}?range=28d`).flush(unconfigured());
    await settle();
  });

  it('opens a window from the URL', async (): Promise<void> => {
    const { backend, settle } = await open('/admin/dashboard?periode=90j');
    backend.expectOne(`${URL}?range=90d`).flush(unconfigured('90d'));
    await settle();
  });

  it('refreshes in the background, then announces the end', async (): Promise<void> => {
    const { backend, root, settle } = await open();
    backend.expectOne(`${URL}?range=28d`).flush(unconfigured());
    await settle();
    const button = (): HTMLButtonElement | undefined =>
      headerButton(root(), (label: string): boolean => label.startsWith('Actualis'));
    button()?.click();
    backend
      .expectOne({ method: 'POST', url: `${URL}/refresh` })
      .flush(
        { startedAt: '2026-11-04T10:00:00.000Z', nextAllowedAt: '2026-11-04T10:10:00.000Z' },
        { status: 202, statusText: 'Accepted' },
      );
    await settle();
    expect(text(button())).toBe('Actualisation…');
    expect(button()?.disabled).toBe(true);
    expect(button()?.getAttribute('aria-busy')).toBe('true');
    // The store polls every 3 s (SEO_REFRESH_POLL_MS), on real timers here.
    await new Promise((resolve: (value: unknown) => void) => setTimeout(resolve, 3100));
    backend.expectOne(`${URL}?range=28d`).flush(unconfigured());
    await settle();
    expect(text(button())).toBe('Actualiser');
    expect(
      TestBed.inject<ToastService>(ToastService)
        .toasts()
        .map((toast) => [toast.type, toast.message]),
    ).toEqual([['success', 'Tableau de bord actualisé.']]);
  }, 10_000);

  it('warns when a refresh comes too soon after the previous one', async (): Promise<void> => {
    const { backend, root, settle } = await open();
    backend.expectOne(`${URL}?range=28d`).flush(unconfigured());
    await settle();
    headerButton(root(), (label: string): boolean => label === 'Actualiser')?.click();
    backend.expectOne(`${URL}/refresh`).flush(
      {
        status: 429,
        code: 'content.seo-refresh-too-soon',
        details: ['2026-11-04T10:10:00.000Z'],
      },
      { status: 429, statusText: 'Too Many Requests' },
    );
    await settle();
    const toast: ReturnType<ToastService['toasts']>[number] | undefined =
      TestBed.inject<ToastService>(ToastService).toasts()[0];
    expect(toast?.type).toBe('warning');
    expect(toast?.message).toBe('Actualisation trop rapprochée de la précédente.');
    expect(toast?.description).toMatch(/^Prochaine actualisation possible à \d{2}:\d{2}\.$/);
  });

  it('keeps the window toggle and « Actualiser » in the header, their full names read on a narrow page too', async (): Promise<void> => {
    const { backend, root, settle } = await open();
    backend.expectOne(`${URL}?range=28d`).flush(reported());
    await settle();
    const header: Element | null = root().querySelector('[data-slot="page-header"]');
    const periods: Element | null | undefined = header?.querySelector('[aria-label="Période"]');
    expect([...(periods?.querySelectorAll('button') ?? [])].map(spoken)).toEqual([
      '7 jours',
      '28 jours',
      '90 jours',
      '1 an',
    ]);
    expect([...(periods?.querySelectorAll('button [aria-hidden="true"]') ?? [])].map(text)).toEqual(
      ['7 j', '28 j', '90 j', '1 an'],
    );
    expect([...(header?.querySelectorAll('button:not([role])') ?? [])].map(spoken)).toContain(
      'Actualiser',
    );
    // The page draws no other bar, and no panel repeats its figures.
    expect(root().querySelectorAll('ui-sidebar-trigger')).toHaveLength(1);
    expect(root().querySelector('aside')).toBeNull();
    expect(headerButton(root(), (label: string): boolean => label === 'Détails')).toBeUndefined();
  });

  it('opens on an overview whose figures choose the daily chart', async (): Promise<void> => {
    const { backend, root, settle } = await open();
    backend.expectOne(`${URL}?range=28d`).flush(reported());
    await settle();
    const group: Element | null = root().querySelector('[aria-label="Chiffre du graphique"]');
    expect(group?.getAttribute('role')).toBe('group');
    expect([...(group?.querySelectorAll('button') ?? [])].map(text)).toEqual([
      'Visiteurs 50 +25 % (favorable)',
      'Pages vues 200 +33,3 % (favorable)',
      'Clics depuis Google 120 +20 % (favorable)',
      'Position moyenne 8,4 1,2 place gagnée (favorable)',
    ]);
    const chart = (): HTMLElement | null => card(root(), 'overview-measure');
    const values = (): string[][] =>
      [...(chart()?.querySelectorAll('table tbody tr') ?? [])].map((row: Element) =>
        [...row.children].map(text),
      );
    expect(measure(root(), 'Visiteurs')?.getAttribute('aria-pressed')).toBe('true');
    expect(text(chart()?.querySelector('h2'))).toBe('Visiteurs par jour');
    expect(chart()?.querySelectorAll('ui-area-chart, ui-line-chart')).toHaveLength(1);
    expect(values()).toEqual([['3 nov.', '3']]);
    // The period of the source drawn, once in the whole tab.
    expect(text(chart())).toContain('Comparé au 9 sept. – 6 oct.');
    expect(text(panel(root())).split('Comparé au')).toHaveLength(2);

    measure(root(), 'Clics depuis Google')?.click();
    await settle();
    expect(measure(root(), 'Visiteurs')?.getAttribute('aria-pressed')).toBe('false');
    expect(text(chart()?.querySelector('h2'))).toBe('Clics depuis Google par jour');
    expect(values()).toEqual([
      ['31 oct.', '4'],
      ['1 nov.', '6'],
    ]);
    expect(text(chart())).toContain('Comparé au 7 sept. – 4 oct.');

    // One tab stop, the arrows between the figures; a position is a line, first place at the top.
    expect(measure(root(), 'Clics depuis Google')?.tabIndex).toBe(0);
    measure(root(), 'Clics depuis Google')?.focus();
    measure(root(), 'Clics depuis Google')?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', keyCode: 39, bubbles: true }),
    );
    expect(document.activeElement).toBe(measure(root(), 'Position moyenne'));
    measure(root(), 'Position moyenne')?.click();
    await settle();
    expect(chart()?.querySelector('ui-line-chart[invert]')).not.toBeNull();
    expect(chart()?.querySelector('ui-area-chart')).toBeNull();
    expect(text(chart())).toContain('Plus haut est meilleur');
    // Pressing the chosen figure again keeps it.
    measure(root(), 'Position moyenne')?.click();
    await settle();
    expect(measure(root(), 'Position moyenne')?.getAttribute('aria-pressed')).toBe('true');
  });

  it('lists what to fix, the most viewed pages, the Google queries and the sources', async (): Promise<void> => {
    const { backend, root, settle } = await open();
    backend.expectOne(`${URL}?range=28d`).flush(reported());
    await settle();
    // The curve first, then what to do, what is read and searched, what to add and the sources.
    expect(
      [...(panel(root())?.querySelectorAll('[data-slot="tile"]') ?? [])].map((tile: Element) =>
        tile.getAttribute('aria-labelledby'),
      ),
    ).toEqual([
      'overview-measure',
      'overview-tasks',
      'overview-pages',
      'overview-queries',
      'overview-create',
      'overview-sources',
    ]);
    const tasks: HTMLElement | null = card(root(), 'overview-tasks');
    expect(text(tasks?.querySelector('h2'))).toBe('À traiter 3');
    expect([...(tasks?.querySelectorAll('li') ?? [])].map(text)).toEqual([
      'ErreurCouverture sans texte alternatifLibrary Trails',
      'AvertissementCollecte en échecGoogle Analytics',
      'AvertissementTitre de recherche trop courtLibrary Trails',
    ]);
    expect(tasks?.querySelector('li a')?.getAttribute('href')).toBe('/admin/articles/p1');
    expect(text(card(root(), 'overview-pages')?.querySelector('li'))).toBe('Accueil120');
    expect([...(card(root(), 'overview-queries')?.querySelectorAll('li') ?? [])].map(text)).toEqual(
      ['morgan exemple80 clics', 'portfolio angular2 clics'],
    );
    const sources: HTMLElement | null = card(root(), 'overview-sources');
    expect([...(sources?.querySelectorAll('li') ?? [])].map(text)).toEqual([
      expect.stringMatching(/^Search ConsoleCollecté le 4 nov\. 2026/),
      expect.stringMatching(/^Google AnalyticsÉchec le 4 nov\. 2026.*, dernier rapport conservé$/),
      expect.stringMatching(/^PageSpeed InsightsCollecté le 4 nov\. 2026/),
      expect.stringMatching(/^Audit SEOCalculé le 4 nov\. 2026/),
    ]);
    expect(
      [...(sources?.querySelectorAll('li > span') ?? [])].map((icon: Element) => icon.className),
    ).toEqual([
      expect.stringContaining('text-success-ink'),
      expect.stringContaining('text-warning-ink'),
      expect.stringContaining('text-success-ink'),
      expect.stringContaining('text-success-ink'),
    ]);

    // A source opens its tab, which takes the focus of the row that left.
    vi.spyOn(window, 'scrollTo').mockImplementation((): void => undefined);
    tasks?.querySelector<HTMLButtonElement>('li button')?.click();
    await settle();
    expect(TestBed.inject<Router>(Router).url).toBe('/admin/dashboard?onglet=audience');
    expect(panel(root())?.querySelector('content-seo-analytics-panel')).not.toBeNull();
    expect(document.activeElement).toBe(trigger(root(), 'Audience'));
  });

  it('says in words what the sources do not measure and keeps the rest of the overview', async (): Promise<void> => {
    const { backend, root, settle } = await open();
    const report: SeoDashboard = reported();
    backend.expectOne(`${URL}?range=28d`).flush({ ...report, analytics: unconfigured().analytics });
    await settle();
    // The first figure with a report opens the chart.
    expect(text(measure(root(), 'Visiteurs'))).toBe('Visiteurs Non configuré');
    expect(measure(root(), 'Clics depuis Google')?.getAttribute('aria-pressed')).toBe('true');
    expect(text(card(root(), 'overview-pages')?.querySelector('p'))).toBe(
      'Google Analytics n’est pas configuré.',
    );
    expect(card(root(), 'overview-queries')?.querySelectorAll('li')).toHaveLength(2);

    measure(root(), 'Visiteurs')?.click();
    await settle();
    const chart: HTMLElement | null = card(root(), 'overview-measure');
    expect(chart?.querySelector('ui-area-chart')).toBeNull();
    expect(text(chart?.querySelector('[data-slot="empty-title"]'))).toBe(
      'Google Analytics n’est pas configuré.',
    );
    vi.spyOn(window, 'scrollTo').mockImplementation((): void => undefined);
    chart?.querySelector<HTMLButtonElement>('[data-slot="empty"] button')?.click();
    await settle();
    expect([...(panel(root())?.querySelectorAll('code') ?? [])].map(text)).toEqual([
      'SEO_GA4_PROPERTY_ID',
    ]);
  });

  it('says when nothing is to be done and shortens a long list to the audit', async (): Promise<void> => {
    const { backend, harness, root, settle } = await open();
    const report: SeoDashboard = reported();
    const analytics: SeoDashboard['analytics'] = report.analytics;
    if (analytics.status !== 'error' || !analytics.data) throw new Error('GA4 fixture expected.');
    const quiet: SeoDashboard = {
      ...report,
      analytics: {
        status: 'ok',
        fetchedAt: '2026-11-04T05:30:00.000Z',
        data: { ...analytics.data, pages: [] },
      },
      audit: { ...AUDIT, projects: [] },
    };
    backend.expectOne(`${URL}?range=28d`).flush(quiet);
    await settle();
    const tasks = (): HTMLElement | null => card(root(), 'overview-tasks');
    expect(text(tasks())).toBe(
      'À traiter Rien à traiter : l’audit ne relève ni erreur ni avertissement.',
    );
    expect(text(card(root(), 'overview-pages')?.querySelector('p'))).toBe(
      'Aucune page vue sur la période.',
    );

    await harness.navigateByUrl('/admin/dashboard?periode=7j');
    backend.expectOne(`${URL}?range=7d`).flush({
      ...quiet,
      range: '7d',
      audit: { ...AUDIT, projects: [], totals: { ...AUDIT.totals, published: 0 } },
    });
    await settle();
    expect(text(tasks())).toContain('aucun article n’est publié');

    await harness.navigateByUrl('/admin/dashboard?periode=90j');
    const [article] = AUDIT.projects;
    if (!article) throw new Error('Audit fixture expected.');
    backend.expectOne(`${URL}?range=90d`).flush({
      ...quiet,
      range: '90d',
      audit: {
        ...AUDIT,
        projects: ['a', 'b', 'c'].map((id: string) => ({ ...article, id, title: id })),
      },
    });
    await settle();
    expect(text(tasks()?.querySelector('h2'))).toBe('À traiter 6');
    expect(tasks()?.querySelectorAll('li')).toHaveLength(5);
    vi.spyOn(window, 'scrollTo').mockImplementation((): void => undefined);
    const all: HTMLButtonElement | undefined = [
      ...(tasks()?.querySelectorAll<HTMLButtonElement>('button') ?? []),
    ].find((button: HTMLButtonElement): boolean => text(button) === 'Voir tout l’audit');
    all?.click();
    await settle();
    expect(panel(root())?.querySelector('content-seo-audit-panel')).not.toBeNull();
  });

  it('offers to retry a failed read', async (): Promise<void> => {
    const { backend, root, settle } = await open();
    backend
      .expectOne(`${URL}?range=28d`)
      .flush(null, { status: 503, statusText: 'Service Unavailable' });
    await settle();
    const alert: Element | null = root().querySelector('[data-slot="alert"]');
    expect(text(alert)).toContain('Impossible de charger le tableau de bord');
    // On a tile, like the notices of every other page: the alert draws no box of its own.
    expect(alert?.parentElement?.hasAttribute('uiTile')).toBe(true);
    expect(alert?.classList).toContain('border-0');
    alert?.querySelector('button')?.click();
    backend.expectOne(`${URL}?range=28d`).flush(unconfigured());
    await settle();
    expect(root().querySelector('[data-slot="alert"]')).toBeNull();
  });
});

import { ContentListPageComponent } from '@internal/content-web-feature/lib/ui/pages/content-list-page/content-list-page.component';
import { LOCALE_ID } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import {
  NavigationEnd,
  Router,
  Scroll,
  provideRouter,
  withComponentInputBinding,
  type Event as RouterEvent,
  type Route,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  CONTENT_SNAPSHOTS,
  provideContentSnapshots,
  provideSiteOrigin,
} from '@vfortin/content-web-data-access';
import { Subject } from 'rxjs';
import type { MockInstance } from 'vitest';
import { CONTENT_ROUTES } from '@internal/content-web-feature/lib/content.routes';
import { ProjectPageComponent } from '@internal/content-web-feature/lib/ui/pages/project-page/project-page.component';
import { ContentSectionsComponent } from '@internal/content-web-feature/lib/ui/sections/content-sections/content-sections.component';

/**
 * Function paragraph
 *
 * @description
 * Builds a contract paragraph made of one plain text node.
 */
const paragraph = (text: string): ArticleNodeFixture => ({
  type: 'paragraph',
  content: [{ type: 'text', text }],
});

/**
 * Function heading
 *
 * @description
 * Builds a contract level-2 heading, which opens a section.
 */
const heading = (text: string): ArticleNodeFixture => ({
  type: 'heading',
  attrs: { level: 2 },
  content: [{ type: 'text', text }],
});

/**
 * Constant ARTICLES
 *
 * @description
 * Published documents of the fixture projects: `crm` has an introduction, four sections, a list and a
 * figure; `library-trails` other sections; `solo` an introduction only.
 */
const ARTICLES: Readonly<Record<string, readonly ArticleNodeFixture[]>> = {
  crm: [
    paragraph('Intro article.'),
    heading('Contexte'),
    paragraph('Contexte.'),
    heading('Ce que j’ai fait'),
    paragraph('Travail.'),
    {
      type: 'bulletList',
      content: [{ type: 'listItem', content: [paragraph('Point.')] }],
    },
    heading('Résultat'),
    paragraph('Résultat.'),
    {
      type: 'figure',
      attrs: {
        src: '/media/3f2b8c1e-7a4d-4e2f-9b1a-0c5d6e7f8a90.webp',
        small: null,
        width: 1200,
        height: 900,
        alt: 'Écran du tableau de bord',
        caption: 'Capture.',
      },
    },
    heading('Ce que je retiens'),
    paragraph('Leçon.'),
  ],
  'library-trails': [
    heading('Genèse'),
    paragraph('Idée.'),
    heading('Architecture'),
    paragraph('Supabase.'),
  ],
  solo: [paragraph('Seulement une introduction.')],
};

/**
 * Constant COVER
 *
 * @description
 * Cover of the `library-trails` fixture, with a 960 px rendition.
 */
const COVER: {
  src: string;
  small: string;
  width: number;
  height: number;
  alt: string;
} = {
  src: '/media/8c9d0e1f-2a3b-4c5d-8e6f-7a8b9c0d1e2f.webp',
  small: '/media/8c9d0e1f-2a3b-4c5d-8e6f-7a8b9c0d1e2f-960.webp',
  width: 2400,
  height: 1350,
  alt: 'Accueil de Library Trails',
};

/**
 * Function project
 *
 * @description
 * Creates a localized project fixture with its article document; only `library-trails` has a cover.
 *
 * @param {string} slug - Identifier and visible title source for the fixture.
 * @param {boolean} featured - Whether the project belongs to the featured group.
 *
 * @returns {ProjectSnapshotFixture} Contract-shaped project fixture for content snapshot tests.
 */
const project = (slug: string, featured: boolean): ProjectSnapshotFixture => ({
  slug,
  title: slug.toUpperCase(),
  summary: 'Résumé.',
  lead: 'Intro.',
  periodLabel: '2026',
  client: 'Client',
  role: 'Rôle',
  place: 'Lieu',
  siteUrl: null,
  techs: ['angular'],
  featured,
  article: { type: 'doc', content: ARTICLES[slug] ?? [] },
  cover: slug === 'library-trails' ? COVER : null,
  seo: {
    title: slug === 'solo' ? 'Solo, projet seul' : null,
    description: null,
    keywords: slug === 'solo' ? ['projet seul'] : [],
  },
});

/**
 * Constant snapshot
 *
 * @description
 * French content fixture with one featured project, two regular projects, and profile facts for home and article rendering assertions.
 *
 * @type {import('@vfortin/content-contracts').ContentSnapshot}
 */
const snapshot = {
  locale: 'fr',
  revision: 1,
  profile: {
    heroIntro: 'Intro.',
    aboutStatement: 'Phrase.',
    aboutLead: 'Après une formation fictive en design.',
    facts: [{ label: 'Basé à', value: 'Ville-Exemple' }],
  },
  projects: [project('library-trails', true), project('crm', false), project('solo', false)],
  timeline: [],
  skills: [
    {
      id: 'front',
      domain: 'Front-end',
      techs: [{ key: 'angular', language: null }],
      usage: 'Interfaces.',
    },
  ],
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
} as const;

beforeEach((): void => {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: LOCALE_ID, useValue: 'fr' },
      provideContentSnapshots({ fr: snapshot, en: { ...snapshot, locale: 'en' } }),
      provideSiteOrigin(),
    ],
  });
});

/**
 * Function renderPage
 *
 * @description
 * Renders the project page for a slug.
 */
async function renderPage(slug: string): Promise<ComponentFixture<ProjectPageComponent>> {
  const fixture: ComponentFixture<ProjectPageComponent> =
    TestBed.createComponent(ProjectPageComponent);
  fixture.componentRef.setInput('slug', slug);
  await fixture.whenStable();
  return fixture;
}

/**
 * Function tocLinks
 *
 * @description
 * Reads the table-of-contents links of a rendered page.
 */
function tocLinks(root: HTMLElement): HTMLAnchorElement[] {
  return [...root.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Sommaire"] a')];
}

/**
 * Function current
 *
 * @description
 * Reads the link of the current section in the table of contents.
 */
function current(root: HTMLElement): string | null | undefined {
  return root
    .querySelector('nav[aria-label="Sommaire"] a[aria-current="true"]')
    ?.getAttribute('href');
}

describe('ContentSectionsComponent', (): void => {
  it('shows the featured project then the others, and leaves out the empty sections', async (): Promise<void> => {
    const fixture: ComponentFixture<ContentSectionsComponent> =
      TestBed.createComponent(ContentSectionsComponent);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(
      [...root.querySelectorAll('#projects article h3 a')].map((link: Element): string[] => [
        link.textContent.trim(),
        link.getAttribute('href') ?? '',
      ]),
    ).toEqual([
      ['LIBRARY-TRAILS', '/articles/library-trails'],
      ['CRM', '/articles/crm'],
      ['SOLO', '/articles/solo'],
    ]);
    // The snapshot holds skills and a profile fact, but no journey step and no question.
    expect(
      [...root.querySelectorAll(':scope > * > section')].map((s: Element): string => s.id),
    ).toEqual(['projects', 'skills', 'about']);
  });

  it('leaves out the projects while none is published', async (): Promise<void> => {
    TestBed.overrideProvider(CONTENT_SNAPSHOTS, {
      useValue: { fr: { ...snapshot, projects: [] } },
    });
    const fixture: ComponentFixture<ContentSectionsComponent> =
      TestBed.createComponent(ContentSectionsComponent);
    await fixture.whenStable();
    expect(
      [...fixture.nativeElement.querySelectorAll(':scope > * > section')].map(
        (s: Element): string => s.id,
      ),
    ).toEqual(['skills', 'about']);
  });

  it('leaves out the about section while the profile has no fact', async (): Promise<void> => {
    const profile: object = { ...snapshot.profile, facts: [] };
    TestBed.overrideProvider(CONTENT_SNAPSHOTS, {
      useValue: { fr: { ...snapshot, profile }, en: { ...snapshot, locale: 'en', profile } },
    });
    const fixture: ComponentFixture<ContentSectionsComponent> =
      TestBed.createComponent(ContentSectionsComponent);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('#about')).toBeNull();
  });

  it('orders the sections as the navigation does once every one has content', async (): Promise<void> => {
    const timeline: object[] = [
      {
        id: 'job',
        kind: 'experience',
        title: 'Développeur',
        place: 'Ville-Exemple',
        description: 'Poste.',
        start: { year: 2023, month: 9 },
        end: null,
        techs: [],
      },
    ];
    const faq: object[] = [{ id: 'place', question: 'Où ?', answer: 'À Ville-Exemple.' }];
    TestBed.overrideProvider(CONTENT_SNAPSHOTS, {
      useValue: {
        fr: { ...snapshot, timeline, faq },
        en: { ...snapshot, locale: 'en', timeline, faq },
      },
    });
    const fixture: ComponentFixture<ContentSectionsComponent> =
      TestBed.createComponent(ContentSectionsComponent);
    await fixture.whenStable();
    expect(
      [...fixture.nativeElement.querySelectorAll(':scope > * > section')].map(
        (s: Element): string => s.id,
      ),
    ).toEqual(['projects', 'skills', 'about', 'journey', 'faq']);
  });

  it('takes the technologies from the projects while the owner lists none', async (): Promise<void> => {
    TestBed.overrideProvider(CONTENT_SNAPSHOTS, {
      useValue: { fr: { ...snapshot, skills: [] }, en: { ...snapshot, locale: 'en', skills: [] } },
    });
    const fixture: ComponentFixture<ContentSectionsComponent> =
      TestBed.createComponent(ContentSectionsComponent);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('#skills h2')?.textContent.trim()).toBe('Ce que je fais');
    expect(
      [...root.querySelectorAll('#skills content-tech-list li')].map((tech: Element): string =>
        tech.textContent.trim(),
      ),
    ).toEqual(['Angular']);
  });

  it('proves each kind of work with the first project of the page that uses it', async (): Promise<void> => {
    const fixture: ComponentFixture<ContentSectionsComponent> =
      TestBed.createComponent(ContentSectionsComponent);
    await fixture.whenStable();
    const links: HTMLAnchorElement[] = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>(
        '#skills a[href^="/articles/"]',
      ),
    ];
    expect(
      links.map((link: HTMLAnchorElement): (string | null)[] => [
        link.textContent.trim(),
        link.getAttribute('href'),
      ]),
    ).toEqual([['Voir LIBRARY-TRAILS', '/articles/library-trails']]);
  });

  it('shows each cover once, as a picture the title of its project already names', async (): Promise<void> => {
    const fixture: ComponentFixture<ContentSectionsComponent> =
      TestBed.createComponent(ContentSectionsComponent);
    await fixture.whenStable();
    const images: HTMLImageElement[] = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLImageElement>('#projects img'),
    ];
    expect(
      images.map((image: HTMLImageElement): (string | null)[] => [
        image.getAttribute('src'),
        image.getAttribute('alt'),
      ]),
    ).toEqual([[COVER.src, '']]);
  });
});

describe('ProjectPageComponent', (): void => {
  it('renders the case study, its neighbours and the document title', async (): Promise<void> => {
    const root: HTMLElement = (await renderPage('crm')).nativeElement;
    expect(root.querySelector('h1')?.textContent?.trim()).toBe('CRM');
    const article: HTMLElement | null = root.querySelector('article');
    expect(article?.firstElementChild?.textContent).toBe('Intro article.');
    expect(root.querySelector('#resultat')?.textContent).toContain('Résultat.');
    expect(root.querySelector('#ce-que-j-ai-fait li')?.textContent).toBe('Point.');
    expect(root.querySelector('#resultat figcaption')?.textContent).toBe('Capture.');
    expect(root.querySelector('#resultat img')?.getAttribute('alt')).toBe(
      'Écran du tableau de bord',
    );
    expect(
      [...root.querySelectorAll('content-project-card h3 a')].map((link: Element): string | null =>
        link.getAttribute('href'),
      ),
    ).toEqual(['/articles/library-trails', '/articles/solo']);
    expect(root.querySelector('a[href="/articles?category=projects"]')).not.toBeNull();
    expect(TestBed.inject<Title>(Title).getTitle()).toBe('CRM — Valentin Fortin');
  });

  it('keeps the punctuation marks of the lead with their word', async (): Promise<void> => {
    const crm: object = { ...snapshot.projects[1], lead: 'Une vue « Mes tâches », des espaces.' };
    TestBed.overrideProvider(CONTENT_SNAPSHOTS, {
      useValue: { fr: { ...snapshot, projects: [snapshot.projects[0], crm] } },
    });
    const root: HTMLElement = (await renderPage('crm')).nativeElement;
    expect(root.querySelector('content-article-header h1 + p')?.textContent.trim()).toBe(
      'Une vue «\u00a0Mes tâches\u00a0», des espaces.',
    );
  });

  it('writes the search metadata of the article and replaces them on the next one', async (): Promise<void> => {
    const fixture: ComponentFixture<ProjectPageComponent> = await renderPage('library-trails');
    const head: HTMLHeadElement = document.head;
    expect(head.querySelector('meta[name="description"]')?.getAttribute('content')).toBe('Résumé.');
    expect(head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://valentin-fortin.pro/fr/articles/library-trails',
    );
    expect(head.querySelector('meta[property="og:image"]')?.getAttribute('content')).toBe(
      `https://valentin-fortin.pro${COVER.src}`,
    );

    fixture.componentRef.setInput('slug', 'solo');
    await fixture.whenStable();
    expect(TestBed.inject<Title>(Title).getTitle()).toBe('Solo, projet seul');
    expect(head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
    expect(head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://valentin-fortin.pro/fr/articles/solo',
    );
    expect(head.querySelectorAll('script[type="application/ld+json"]')).toHaveLength(1);
    expect(head.querySelector('meta[property="og:image"]')).toBeNull();

    fixture.destroy();
    expect(head.querySelector('[data-page-seo]')).toBeNull();
    expect(head.querySelector('meta[property="og:title"]')).toBeNull();
  });

  it('opens one labelled section per level-2 heading and lists them in the table of contents', async (): Promise<void> => {
    const root: HTMLElement = (await renderPage('crm')).nativeElement;
    const sections: HTMLElement[] = [...root.querySelectorAll<HTMLElement>('article > section')];
    expect(sections.map((section: HTMLElement): string => section.id)).toEqual([
      'contexte',
      'ce-que-j-ai-fait',
      'resultat',
      'ce-que-je-retiens',
    ]);
    for (const section of sections) {
      expect(section.hasAttribute('data-spy')).toBe(true);
      const title: HTMLElement | null = section.querySelector(':scope > h2');
      expect(section.getAttribute('aria-labelledby')).toBe(title?.id);
      expect(title?.id).toBe(`article-heading_${section.id}`);
    }
    expect(sections[0]?.querySelector('h2')?.className).toContain('font-display');
    const links: HTMLAnchorElement[] = tocLinks(root);
    expect(
      links.map((link: HTMLAnchorElement): string | null => link.getAttribute('href')),
    ).toEqual(['/#contexte', '/#ce-que-j-ai-fait', '/#resultat', '/#ce-que-je-retiens']);
    expect(links.map((link: HTMLAnchorElement): string | null => link.textContent)).toEqual([
      'Contexte',
      'Ce que j’ai fait',
      'Résultat',
      'Ce que je retiens',
    ]);
    expect(
      sections.map((section: HTMLElement): string | undefined =>
        section.querySelector('h2')?.textContent?.trim(),
      ),
    ).toEqual(['Contexte', 'Ce que j’ai fait', 'Résultat', 'Ce que je retiens']);
    expect(
      links.map((link: HTMLAnchorElement): string | null => link.getAttribute('aria-current')),
    ).toEqual(['true', null, null, null]);
  });

  it('opens with its cover, first and described, when there is one', async (): Promise<void> => {
    const plain: HTMLElement = (await renderPage('crm')).nativeElement;
    expect(plain.querySelector('img[fetchpriority="high"]')).toBeNull();

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'fr' },
        provideContentSnapshots({ fr: snapshot, en: { ...snapshot, locale: 'en' } }),
        provideSiteOrigin(),
      ],
    });
    const root: HTMLElement = (await renderPage('library-trails')).nativeElement;
    const cover: HTMLImageElement | null = root.querySelector('img[fetchpriority="high"]');
    expect(cover?.getAttribute('src')).toBe(COVER.src);
    expect(cover?.getAttribute('srcset')).toBe(`${COVER.small} 960w, ${COVER.src} 2400w`);
    expect(cover?.getAttribute('alt')).toBe('Accueil de Library Trails');
    expect(cover?.hasAttribute('loading')).toBe(false);
  });

  it('shows the phone capture beside the cover in its header, and only there', async (): Promise<void> => {
    const phone: typeof COVER = {
      ...COVER,
      src: '/media/phone.webp',
      width: 900,
      height: 1950,
      alt: 'Accueil sur téléphone',
    };
    const projects: object[] = snapshot.projects.map((item: ProjectSnapshotFixture): object => ({
      ...item,
      cover: { ...COVER, phone },
    }));
    TestBed.overrideProvider(CONTENT_SNAPSHOTS, {
      useValue: { fr: { ...snapshot, projects }, en: { ...snapshot, locale: 'en', projects } },
    });
    const root: HTMLElement = (await renderPage('crm')).nativeElement;
    expect(
      [...root.querySelectorAll('content-article-cover img')].map((image: Element): string | null =>
        image.getAttribute('alt'),
      ),
    ).toEqual(['Accueil de Library Trails', 'Accueil sur téléphone']);
    for (const card of root.querySelectorAll('content-project-card')) {
      expect(card.querySelectorAll('img')).toHaveLength(1);
    }
  });

  it('hides the table of contents of an article without sections', async (): Promise<void> => {
    const root: HTMLElement = (await renderPage('solo')).nativeElement;
    expect(root.querySelector('nav[aria-label="Sommaire"]')).toBeNull();
    expect(root.querySelector('article')?.textContent).toBe('Seulement une introduction.');
  });

  it('renders nothing for an unknown project', async (): Promise<void> => {
    const fixture: ComponentFixture<ProjectPageComponent> = await renderPage('unknown');
    expect(fixture.nativeElement.querySelector('article')).toBeNull();
  });

  describe('scrollspy', (): void => {
    let tops: Record<string, number> = {};

    beforeEach((): void => {
      tops = {};
      vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(5000);
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
      ): DOMRect {
        return new DOMRect(0, (tops[this.id] ?? 600) - window.scrollY, 100, 100);
      });
    });

    afterEach((): void => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    async function nextFrame(fixture: ComponentFixture<ProjectPageComponent>): Promise<void> {
      await new Promise<void>((resolve): void => {
        window.requestAnimationFrame((): void => resolve());
      });
      await fixture.whenStable();
    }

    async function scroll(fixture: ComponentFixture<ProjectPageComponent>): Promise<void> {
      window.dispatchEvent(new Event('scroll'));
      await nextFrame(fixture);
    }

    it('keeps the last heading above the reading line current until the next one arrives', async (): Promise<void> => {
      const fixture: ComponentFixture<ProjectPageComponent> = await renderPage('crm');
      tops = { contexte: -400, 'ce-que-j-ai-fait': -130, resultat: 10 };
      await scroll(fixture);
      expect(current(fixture.nativeElement)).toBe('/#ce-que-j-ai-fait');
      tops['resultat'] = 0.5;
      await scroll(fixture);
      expect(current(fixture.nativeElement)).toBe('/#resultat');
      tops['resultat'] = 10;
      await scroll(fixture);
      expect(current(fixture.nativeElement)).toBe('/#ce-que-j-ai-fait');
    });

    it('tracks only the sections of the next article after navigation', async (): Promise<void> => {
      const fixture: ComponentFixture<ProjectPageComponent> = await renderPage('crm');
      tops = { resultat: -60 };
      await scroll(fixture);
      expect(current(fixture.nativeElement)).toBe('/#resultat');
      fixture.componentRef.setInput('slug', 'library-trails');
      await fixture.whenStable();
      const root: HTMLElement = fixture.nativeElement;
      expect(current(root)).toBe('/#genese');
      tops['architecture'] = -60;
      await scroll(fixture);
      expect(current(root)).toBe('/#architecture');
    });

    it('keeps the first section current while the page does not scroll', async (): Promise<void> => {
      vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(window.innerHeight);
      const fixture: ComponentFixture<ProjectPageComponent> = await renderPage('crm');
      tops = { resultat: -60 };
      await scroll(fixture);
      expect(current(fixture.nativeElement)).toBe('/#contexte');
    });

    it('marks each of the last sections in turn when the page ends before they reach the reading line', async (): Promise<void> => {
      const limit: number = 5000 - window.innerHeight;
      const fixture: ComponentFixture<ProjectPageComponent> = await renderPage('crm');
      const root: HTMLElement = fixture.nativeElement;
      // The last two would need 200 and 500 px more.
      tops = {
        contexte: 400,
        'ce-que-j-ai-fait': limit - 100,
        resultat: limit + 200,
        'ce-que-je-retiens': limit + 500,
      };
      const marks: (string | null | undefined)[] = [];
      for (const left of [600, 200, 100, 0]) {
        vi.stubGlobal('scrollY', limit - left);
        await scroll(fixture);
        marks.push(current(root));
      }
      expect(marks).toEqual([
        '/#contexte',
        '/#ce-que-j-ai-fait',
        '/#resultat',
        '/#ce-que-je-retiens',
      ]);
    });

    it('keeps the selected fragment aligned through a resize and releases it once the reader acts', async (): Promise<void> => {
      const events: Subject<RouterEvent> = new Subject<RouterEvent>();
      vi.spyOn(TestBed.inject<Router>(Router), 'events', 'get').mockReturnValue(
        events.asObservable(),
      );
      const scrollTo: MockInstance<Window['scrollTo']> = vi
        .spyOn(window, 'scrollTo')
        .mockImplementation((options?: ScrollToOptions | number, y?: number): void => {
          vi.stubGlobal('scrollY', typeof options === 'number' ? (y ?? 0) : (options?.top ?? 0));
        });
      let resize: () => void = (): void => undefined;
      vi.stubGlobal(
        'ResizeObserver',
        class implements ResizeObserver {
          public readonly unobserve: ResizeObserver['unobserve'] = vi.fn();
          public readonly disconnect: ResizeObserver['disconnect'] = vi.fn();

          public constructor(private readonly callback: ResizeObserverCallback) {}

          public observe(element: Element): void {
            if (element === document.documentElement) resize = (): void => this.callback([], this);
          }
        },
      );

      tops = { contexte: 400, 'ce-que-j-ai-fait': 700, resultat: 1200, 'ce-que-je-retiens': 1600 };
      const fixture: ComponentFixture<ProjectPageComponent> = await renderPage('crm');
      const root: HTMLElement = fixture.nativeElement;
      const first: HTMLElement | null = root.querySelector('#contexte');
      if (!first) throw new Error('Missing first article section');
      first.style.scrollMarginTop = '80px';

      const navigation: NavigationEnd = new NavigationEnd(1, '/#resultat', '/#resultat');
      events.next(navigation);
      events.next(new Scroll(navigation, null, 'resultat'));
      await nextFrame(fixture);
      expect(scrollTo).toHaveBeenLastCalledWith({ top: 1120, behavior: 'instant' });
      expect(current(root)).toBe('/#resultat');

      tops['resultat'] = 1370;
      resize();
      await nextFrame(fixture);
      expect(scrollTo).toHaveBeenLastCalledWith({ top: 1290, behavior: 'instant' });

      // The browser's own glide to the fragment ends a few pixels away: the reader has not moved on.
      await nextFrame(fixture);
      vi.stubGlobal('scrollY', 1292);
      await scroll(fixture);
      expect(current(root)).toBe('/#resultat');
      tops['resultat'] = 1400;
      resize();
      await nextFrame(fixture);
      expect(scrollTo).toHaveBeenLastCalledWith({ top: 1320, behavior: 'instant' });

      // A drag of the scrollbar: the browser sends its pointer event before the scroll.
      window.dispatchEvent(new Event('pointerdown'));
      vi.stubGlobal('scrollY', 1150);
      await scroll(fixture);
      expect(current(root)).toBe('/#ce-que-j-ai-fait');
      scrollTo.mockClear();
      tops['resultat'] = 1450;
      resize();
      await nextFrame(fixture);
      expect(scrollTo).not.toHaveBeenCalled();

      events.next(new Scroll(navigation, null, 'resultat'));
      await nextFrame(fixture);
      expect(scrollTo).toHaveBeenLastCalledWith({ top: 1370, behavior: 'instant' });
      window.dispatchEvent(new Event('wheel'));
      scrollTo.mockClear();
      tops['resultat'] = 1510;
      resize();
      await nextFrame(fixture);
      expect(scrollTo).not.toHaveBeenCalled();

      // The page ends before the title reaches the line: its entry is the one that was asked for.
      tops['resultat'] = 5000 - 300;
      tops['ce-que-je-retiens'] = 5000 - 100;
      events.next(new Scroll(navigation, null, 'resultat'));
      await nextFrame(fixture);
      expect(scrollTo).toHaveBeenLastCalledWith({
        top: 5000 - window.innerHeight,
        behavior: 'instant',
      });
      await scroll(fixture);
      expect(current(root)).toBe('/#resultat');
      window.dispatchEvent(new Event('wheel'));
      scrollTo.mockClear();
      tops = { ...tops, resultat: 1510, 'ce-que-je-retiens': 1600 };

      events.next(new Scroll(navigation, [0, 1150], 'resultat'));
      vi.stubGlobal('scrollY', 1150);
      await scroll(fixture);
      expect(scrollTo).not.toHaveBeenCalled();
      expect(current(root)).toBe('/#ce-que-j-ai-fait');

      // The diagrams above are drawn after the way back: the browser follows the text that was there by mistake.
      const grow = async (height: number, scrollY: number): Promise<void> => {
        vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(height);
        vi.stubGlobal('scrollY', scrollY);
        resize();
        await nextFrame(fixture);
      };
      await grow(9000, 1400);
      expect(scrollTo).toHaveBeenLastCalledWith({ top: 1150, behavior: 'instant' });
      window.dispatchEvent(new Event('wheel'));
      scrollTo.mockClear();
      await grow(9500, 1300);
      expect(scrollTo).not.toHaveBeenCalled();
    });
  });
});

describe('CONTENT_ROUTES', (): void => {
  it('loads the case study page on demand', async (): Promise<void> => {
    const route: Route | undefined = CONTENT_ROUTES.find(
      (r): boolean => r.path === 'articles/:slug',
    );
    await expect(route?.loadComponent?.()).resolves.toBe(ProjectPageComponent);
  });
});

/** Node of an article document in the raw snapshot, as the contract defines it. */
interface ArticleNodeFixture {
  type: string;
  attrs?: Record<string, unknown>;
  text?: string;
  content?: readonly ArticleNodeFixture[];
}

/** Raw localized project fields supplied to the snapshot provider in this feature test. */
interface ProjectSnapshotFixture {
  slug: string;
  title: string;
  summary: string;
  lead: string;
  periodLabel: string;
  client: string;
  role: string;
  place: string;
  siteUrl: string | null;
  techs: string[];
  featured: boolean;
  article: { type: 'doc'; content: readonly ArticleNodeFixture[] };
  cover: typeof COVER | null;
  seo: { title: string | null; description: string | null; keywords: string[] };
}

describe('public collection previews', (): void => {
  it('limits the homepage to four projects and links to the full collection', async (): Promise<void> => {
    TestBed.overrideProvider(CONTENT_SNAPSHOTS, {
      useValue: {
        fr: {
          ...snapshot,
          projects: Array.from({ length: 7 }, (_, index) => ({
            ...snapshot.projects[0],
            slug: `project-${index}`,
            featured: index === 0,
          })),
        },
      },
    });
    const fixture: ComponentFixture<ContentSectionsComponent> =
      TestBed.createComponent(ContentSectionsComponent);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelectorAll('#projects article')).toHaveLength(4);
    expect(
      root.querySelector('#projects a[href="/articles?category=projects"]')?.textContent.trim(),
    ).toBe('Tous les projets');
  });

  it('leaves out the link to the projects when the homepage shows them all', async (): Promise<void> => {
    // An article of another kind is not in the list the link opens.
    const article: object = {
      ...snapshot.projects[0],
      slug: 'notes',
      taxonomy: { category: { key: 'engineering', label: 'Engineering' }, tags: [] },
    };
    TestBed.overrideProvider(CONTENT_SNAPSHOTS, {
      useValue: { fr: { ...snapshot, articles: [article] } },
    });
    const fixture: ComponentFixture<ContentSectionsComponent> =
      TestBed.createComponent(ContentSectionsComponent);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelectorAll('#projects article')).toHaveLength(3);
    expect(root.querySelector('#projects a[href="/articles?category=projects"]')).toBeNull();
  });
});

it('restores search and valid facets from an article list URL', async (): Promise<void> => {
  TestBed.configureTestingModule({
    providers: [provideRouter(CONTENT_ROUTES, withComponentInputBinding())],
  });
  TestBed.overrideProvider(CONTENT_SNAPSHOTS, {
    useValue: {
      fr: {
        ...snapshot,
        articles: [
          {
            ...snapshot.projects[0],
            slug: 'angular-notes',
            title: 'Angular notes',
            taxonomy: {
              category: { key: 'engineering', label: 'Engineering' },
              tags: [{ key: 'angular', label: 'Angular' }],
            },
          },
          {
            ...snapshot.projects[0],
            slug: 'design-notes',
            title: 'Design notes',
            taxonomy: {
              category: { key: 'design', label: 'Design' },
              tags: [{ key: 'angular', label: 'Angular' }],
            },
          },
        ],
      },
    },
  });
  const harness: RouterTestingHarness = await RouterTestingHarness.create();
  await harness.navigateByUrl(
    '/articles?q=ANGULAR&category=engineering&category=missing&tag=angular',
    ContentListPageComponent,
  );
  const root: HTMLElement | null = harness.routeNativeElement;
  if (!root) throw new Error('Article collection was not rendered');
  expect(root.querySelector<HTMLInputElement>('input[type="search"]')?.value).toBe('ANGULAR');
  expect(
    [...root.querySelectorAll('fieldset')].map((filter) => [
      filter.querySelector('legend')?.textContent?.trim(),
      ...[...filter.querySelectorAll('label:has(:checked)')].map((choice) =>
        choice.textContent?.trim(),
      ),
    ]),
  ).toEqual([
    ['Catégorie', 'Engineering'],
    ['Technologies', 'Angular'],
  ]);
  expect(root.querySelectorAll('content-project-card')).toHaveLength(1);
  expect(root.querySelector('content-project-card a')?.getAttribute('href')).toBe(
    '/articles/angular-notes',
  );
});

it('counts the results and writes each filter change in the URL', async (): Promise<void> => {
  TestBed.configureTestingModule({
    providers: [provideRouter(CONTENT_ROUTES, withComponentInputBinding())],
  });
  TestBed.overrideProvider(CONTENT_SNAPSHOTS, {
    useValue: {
      fr: {
        ...snapshot,
        articles: ['angular', 'design'].map((key: string) => ({
          ...snapshot.projects[0],
          slug: `${key}-notes`,
          title: `${key} notes`,
          taxonomy: {
            category: { key, label: key },
            tags: [{ key: 'angular', label: 'Angular' }],
          },
        })),
      },
    },
  });
  const harness: RouterTestingHarness = await RouterTestingHarness.create();
  await harness.navigateByUrl('/articles?q=nothing', ContentListPageComponent);
  const root: HTMLElement | null = harness.routeNativeElement;
  if (!root) throw new Error('Article collection was not rendered');
  const router: Router = TestBed.inject(Router);
  const status = (): HTMLElement | null => root.querySelector('p[role="status"]');
  expect(status()?.textContent?.trim()).toBe('Aucun résultat.');

  const search: HTMLInputElement | null = root.querySelector('input[type="search"]');
  if (!search) throw new Error('The search input is missing.');
  search.value = 'notes';
  search.dispatchEvent(new Event('input', { bubbles: true }));
  await harness.fixture.whenStable();
  expect(status()?.textContent?.trim()).toBe('2 articles');
  expect(router.url).toBe('/articles?q=notes');

  search.value = 'design';
  search.dispatchEvent(new Event('input', { bubbles: true }));
  await harness.fixture.whenStable();
  expect(status()?.textContent?.trim()).toBe('1 article');

  await harness.navigateByUrl('/articles?tag=angular', ContentListPageComponent);
  root.querySelector<HTMLInputElement>('input[type="checkbox"]:checked')?.click();
  await harness.fixture.whenStable();
  expect(router.url).toBe('/articles');
});

it('lists the technologies that the most articles use first', async (): Promise<void> => {
  TestBed.configureTestingModule({
    providers: [provideRouter(CONTENT_ROUTES, withComponentInputBinding())],
  });
  TestBed.overrideProvider(CONTENT_SNAPSHOTS, {
    useValue: {
      fr: {
        ...snapshot,
        projects: [],
        articles: [['vue', 'docker'], ['docker'], ['angular', 'veille']].map(
          (tags: string[], index: number) => ({
            ...snapshot.projects[0],
            slug: `notes-${index}`,
            techs: [],
            taxonomy: {
              category: { key: 'notes', label: 'Notes' },
              tags: tags.map((key: string) => ({ key, label: key })),
            },
          }),
        ),
      },
    },
  });
  const harness: RouterTestingHarness = await RouterTestingHarness.create();
  await harness.navigateByUrl('/articles', ContentListPageComponent);
  const filter: HTMLFieldSetElement | null | undefined =
    harness.routeNativeElement?.querySelector('fieldset:last-of-type');
  // A subject of the owner's own stands among the technologies.
  expect(filter?.querySelector('legend')?.textContent?.trim()).toBe('Technologies et sujets');
  expect(
    [...(filter?.querySelectorAll('label') ?? [])].map((choice) =>
      choice.textContent?.replace(/\s+/g, ' ').trim(),
    ),
  ).toEqual(['Docker 2', 'Angular 1', 'veille 1', 'Vue.js 1']);
});

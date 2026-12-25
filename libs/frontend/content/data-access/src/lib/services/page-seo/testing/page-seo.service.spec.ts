import { DOCUMENT, LOCALE_ID, effect } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import type { ProjectArticle } from '@vfortin/content-web-model';
import { provideSiteOrigin } from '@internal/content-web-data-access/lib/providers/site-origin/site-origin.provider';
import { PageSeoService } from '@internal/content-web-data-access/lib/services/page-seo/page-seo.service';
import { SiteCopyService } from '@internal/content-web-data-access/lib/services/site-copy/site-copy.service';

/**
 * Function article
 *
 * @description
 * Builds a case study with optional overrides.
 */
const article = (overrides: Partial<ProjectArticle> = {}): ProjectArticle => ({
  slug: 'library-trails',
  title: 'Library Trails',
  summary: 'Une application mobile pour suivre ses séries.',
  periodLabel: '2026',
  techs: ['flutter'],
  featured: true,
  cover: {
    src: '/media/8c9d0e1f-2a3b-4c5d-8e6f-7a8b9c0d1e2f.webp',
    small: null,
    width: 2400,
    height: 1350,
    alt: 'Accueil de Library Trails',
  },
  lead: 'Flutter et Supabase.',
  client: 'Projet personnel',
  role: 'Développement',
  place: 'Android et iOS',
  site: null,
  intro: [],
  sections: [],
  seo: { title: null, description: null, keywords: [] },
  ...overrides,
});

/**
 * Function setup
 *
 * @description
 * Creates the service for a locale with a trailing-slash origin, which the provider normalizes.
 */
function setup(locale: string = 'fr'): { seo: PageSeoService; head: HTMLHeadElement } {
  TestBed.configureTestingModule({
    providers: [
      { provide: LOCALE_ID, useValue: locale },
      provideSiteOrigin('https://example.test/'),
    ],
  });
  const head: HTMLHeadElement = TestBed.inject<Document>(DOCUMENT).head;
  head.querySelectorAll('meta, link, script').forEach((element: Element): void => element.remove());
  return { seo: TestBed.inject<PageSeoService>(PageSeoService), head };
}

/**
 * Function content
 *
 * @description
 * Reads the content of a meta tag, `null` when absent.
 */
const content = (head: HTMLHeadElement, selector: string): string | null =>
  head.querySelector(`meta[${selector}]`)?.getAttribute('content') ?? null;

/**
 * Function publishSocialImage
 *
 * @description
 * Publishes the settings of an owner who only chose a social image, as `SiteContentService` does once it
 * has read the snapshot.
 */
function publishSocialImage(): void {
  const copy: SiteCopyService = TestBed.inject<SiteCopyService>(SiteCopyService);
  copy.publish({
    ...copy.settings(),
    socialImage: { src: '/media/card.webp', small: null, width: 1200, height: 630, alt: '' },
  });
}

/**
 * Function shareImage
 *
 * @description
 * Reads the image of the social cards: address, size and alternative text of Open Graph, then the card,
 * the address and the alternative text of Twitter.
 */
const shareImage = (head: HTMLHeadElement): (string | null)[] =>
  [
    'property="og:image"',
    'property="og:image:width"',
    'property="og:image:height"',
    'property="og:image:alt"',
    'name="twitter:card"',
    'name="twitter:image"',
    'name="twitter:image:alt"',
  ].map((selector: string): string | null => content(head, selector));

describe('PageSeoService', (): void => {
  it('writes the title, description, links, social tags and JSON-LD of a case study', (): void => {
    const { seo, head } = setup();
    seo.project(article());

    expect(TestBed.inject<Title>(Title).getTitle()).toBe('Library Trails — Valentin Fortin');
    expect(content(head, 'name="description"')).toBe(
      'Une application mobile pour suivre ses séries.',
    );
    expect(head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://example.test/fr/articles/library-trails',
    );
    expect(
      [...head.querySelectorAll('link[rel="alternate"]')].map((link: Element): string[] => [
        link.getAttribute('hreflang') ?? '',
        link.getAttribute('href') ?? '',
      ]),
    ).toEqual([
      ['fr', 'https://example.test/fr/articles/library-trails'],
      ['en', 'https://example.test/en/articles/library-trails'],
      ['x-default', 'https://example.test/fr/articles/library-trails'],
    ]);
    expect(content(head, 'name="keywords"')).toBe('flutter');
    expect(content(head, 'property="og:type"')).toBe('article');
    expect(content(head, 'property="og:site_name"')).toBe('Valentin Fortin');
    expect(content(head, 'property="og:locale"')).toBe('fr_FR');
    expect(content(head, 'property="og:locale:alternate"')).toBe('en_GB');
    expect(content(head, 'property="og:image"')).toBe(
      'https://example.test/media/8c9d0e1f-2a3b-4c5d-8e6f-7a8b9c0d1e2f.webp',
    );
    expect(content(head, 'property="og:image:width"')).toBe('2400');
    expect(content(head, 'property="og:image:height"')).toBe('1350');
    expect(content(head, 'property="og:image:alt"')).toBe('Accueil de Library Trails');
    expect(content(head, 'name="twitter:card"')).toBe('summary_large_image');

    const scripts: NodeListOf<Element> = head.querySelectorAll(
      'script[type="application/ld+json"]',
    );
    expect(scripts).toHaveLength(1);
    expect(JSON.parse(scripts[0]?.textContent ?? '')).toMatchObject({
      '@type': 'CreativeWork',
      headline: 'Library Trails',
      inLanguage: 'fr',
    });
  });

  it('replaces the tags of the previous project instead of adding new ones', (): void => {
    const { seo, head } = setup('en');
    seo.project(article());
    seo.project(
      article({
        slug: 'workshop-calendar',
        title: 'Workshop Calendar',
        techs: [],
        cover: null,
        seo: {
          title: 'Workshop Calendar for research',
          description: 'Custom description.',
          keywords: [],
        },
      }),
    );

    expect(head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
    expect(head.querySelectorAll('link[rel="alternate"]')).toHaveLength(3);
    expect(head.querySelectorAll('script[type="application/ld+json"]')).toHaveLength(1);
    expect(head.querySelectorAll('meta[property="og:title"]')).toHaveLength(1);
    expect(TestBed.inject<Title>(Title).getTitle()).toBe('Workshop Calendar for research');
    expect(content(head, 'property="og:url"')).toBe(
      'https://example.test/en/articles/workshop-calendar',
    );
    expect(content(head, 'property="og:locale"')).toBe('en_GB');
    expect(content(head, 'property="og:image"')).toBeNull();
    expect(content(head, 'name="twitter:image"')).toBeNull();
    expect(content(head, 'name="twitter:card"')).toBe('summary');
    // Neither keywords nor technologies: the previous project's keywords are removed.
    expect(content(head, 'name="keywords"')).toBeNull();
    expect(head.querySelectorAll('meta[name="description"]')).toHaveLength(1);
  });

  it('removes the tags written by a prerendered page before writing its own', (): void => {
    const { seo, head } = setup();
    const stale: HTMLLinkElement = document.createElement('link');
    stale.setAttribute('data-page-seo', '');
    stale.setAttribute('rel', 'canonical');
    stale.setAttribute('href', 'https://example.test/articles/old');
    head.append(stale);

    seo.project(article());

    expect(
      [...head.querySelectorAll('link[rel="canonical"]')].map((link: Element): string | null =>
        link.getAttribute('href'),
      ),
    ).toEqual(['https://example.test/fr/articles/library-trails']);
  });

  it('writes a website page without an image or JSON-LD', (): void => {
    const { seo, head } = setup();
    seo.website({ title: 'Valentin Fortin', description: 'Portfolio.', path: '/' });

    expect(content(head, 'property="og:type"')).toBe('website');
    expect(head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://example.test/fr/',
    );
    expect(head.querySelector('script[type="application/ld+json"]')).toBeNull();
    expect(shareImage(head)).toEqual([null, null, null, null, 'summary', null, null]);
  });

  it('gives the social image of the owner to a fixed page, named by the title of the page', (): void => {
    const { seo, head } = setup('en');
    publishSocialImage();
    seo.website({ title: 'Legal notice', description: 'Publisher.', path: '/legal-notice' });

    expect(shareImage(head)).toEqual([
      'https://example.test/media/card.webp',
      '1200',
      '630',
      'Legal notice',
      'summary_large_image',
      'https://example.test/media/card.webp',
      'Legal notice',
    ]);
  });

  it('gives it to an article without a cover too, and leaves the others their cover', (): void => {
    const { seo, head } = setup();
    publishSocialImage();
    seo.project(article({ cover: null }));

    expect(shareImage(head)).toEqual([
      'https://example.test/media/card.webp',
      '1200',
      '630',
      'Library Trails — Valentin Fortin',
      'summary_large_image',
      'https://example.test/media/card.webp',
      'Library Trails — Valentin Fortin',
    ]);
    // The card of the site is no picture of the work that the JSON-LD describes.
    expect(
      JSON.parse(head.querySelector('script[type="application/ld+json"]')?.textContent ?? ''),
    ).not.toHaveProperty('image');

    seo.project(article());
    expect(content(head, 'property="og:image"')).toBe(
      'https://example.test/media/8c9d0e1f-2a3b-4c5d-8e6f-7a8b9c0d1e2f.webp',
    );
    expect(content(head, 'property="og:image:alt"')).toBe('Accueil de Library Trails');
  });

  it('writes the page again with the social image when the settings come after it', (): void => {
    const { seo, head } = setup();
    TestBed.runInInjectionContext((): void => {
      effect((): void => {
        seo.website({ title: 'Articles', description: 'Études de cas.', path: '/articles' });
      });
    });
    TestBed.tick();
    expect(content(head, 'property="og:image"')).toBeNull();

    publishSocialImage();
    TestBed.tick();
    expect(content(head, 'property="og:image"')).toBe('https://example.test/media/card.webp');
    expect(head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
  });

  it('writes the site description on a page without its own metadata', (): void => {
    const { seo, head } = setup();
    seo.setSiteDescription('Description du site.');

    expect(content(head, 'name="description"')).toBe('Description du site.');
  });

  it('keeps the description of a server-rendered page until that page is hydrated', (): void => {
    const { seo, head } = setup();
    const description: HTMLMetaElement = document.createElement('meta');
    description.setAttribute('name', 'description');
    description.setAttribute('content', 'Description de la page.');
    const canonical: HTMLLinkElement = document.createElement('link');
    canonical.setAttribute('data-page-seo', '');
    canonical.setAttribute('rel', 'canonical');
    head.append(description, canonical);

    seo.setSiteDescription('Description du site.');
    expect(content(head, 'name="description"')).toBe('Description de la page.');

    seo.project(article());
    expect(content(head, 'name="description"')).toBe(
      'Une application mobile pour suivre ses séries.',
    );
    seo.clear();
    expect(content(head, 'name="description"')).toBe('Description du site.');
  });

  it('clears the page tags and restores the site description', (): void => {
    const { seo, head } = setup();
    seo.setSiteDescription('Description du site.');
    seo.project(article());

    seo.clear();

    expect(content(head, 'name="description"')).toBe('Description du site.');
    expect(head.querySelector('[data-page-seo]')).toBeNull();
    expect(head.querySelector('meta[property^="og:"]')).toBeNull();
    expect(head.querySelector('meta[name^="twitter:"]')).toBeNull();
    expect(head.querySelector('meta[name="keywords"]')).toBeNull();
  });

  it('leaves the description alone on clear when no site description was set', (): void => {
    const { seo, head } = setup();
    seo.project(article());

    seo.clear();

    expect(content(head, 'name="description"')).toBe(
      'Une application mobile pour suivre ses séries.',
    );
  });
});

import { LOCALE_ID } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { Location } from '@angular/common';
import { provideRouter } from '@angular/router';
import type { ArticleSection, EditorialArticle } from '@vfortin/content-web-data-access/admin';
import type { ContentLocale } from '@vfortin/ui';
import { ArticlePreviewComponent } from '@internal/content-web-feature-admin/lib/ui/components/article-preview/article-preview.component';

/** Section of one paragraph. */
const section = (id: string, label: string): ArticleSection => ({
  id,
  label,
  blocks: [{ kind: 'paragraph', content: [{ kind: 'text', text: `Texte de ${label}.` }] }],
});

/**
 * Function article
 *
 * @description
 * Project of two sections, without a cover, whose introduction holds two links.
 *
 * @param {Partial<EditorialArticle>} [overrides] - Changed fields.
 *
 * @returns {EditorialArticle} Article of the site.
 */
const article = (overrides: Partial<EditorialArticle> = {}): EditorialArticle => ({
  slug: 'library-trails',
  title: 'Parcours de lecture',
  summary: 'Résumé',
  periodLabel: '2026',
  techs: ['angular'],
  featured: false,
  lead: 'Chapô',
  client: 'Bibliothèque fictive',
  role: 'Développement',
  place: 'Web',
  site: null,
  cover: null,
  seo: { title: 'Parcours de lecture', description: 'Résumé', keywords: [] },
  taxonomy: { category: { key: 'projects', label: 'Projets' }, tags: [] },
  intro: [
    {
      kind: 'paragraph',
      content: [
        {
          kind: 'link',
          href: 'https://example.com/docs',
          external: true,
          content: [{ kind: 'text', text: 'La documentation' }],
        },
        {
          kind: 'link',
          href: 'mailto:contact@example.com',
          external: false,
          content: [{ kind: 'text', text: 'Écrire' }],
        },
      ],
    },
  ],
  sections: [section('contexte', 'Contexte'), section('bilan', 'Bilan')],
  ...overrides,
});

describe('ArticlePreviewComponent', (): void => {
  beforeEach((): void => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: LOCALE_ID, useValue: 'fr' }],
    });
    vi.spyOn(TestBed.inject<Location>(Location), 'path').mockReturnValue(
      '/admin/articles/a/preview',
    );
  });

  afterEach((): void => {
    vi.restoreAllMocks();
  });

  /**
   * Function mount
   *
   * @description
   * Renders an article in a language, in the page so that it can take the focus.
   *
   * @param {EditorialArticle} shown - Article.
   * @param {ContentLocale} [locale] - Its language.
   *
   * @returns {Promise<ComponentFixture<ArticlePreviewComponent>>} Fixture.
   */
  const mount = async (
    shown: EditorialArticle,
    locale: ContentLocale = 'fr',
  ): Promise<ComponentFixture<ArticlePreviewComponent>> => {
    const fixture: ComponentFixture<ArticlePreviewComponent> =
      TestBed.createComponent(ArticlePreviewComponent);
    fixture.componentRef.setInput('article', shown);
    fixture.componentRef.setInput('locale', locale);
    await fixture.whenStable();
    return fixture;
  };

  /** Facts under the panel, as label and value. */
  const facts = (root: HTMLElement): [string, string][] =>
    [...root.querySelectorAll('dl > div')].map((fact: Element): [string, string] => [
      fact.querySelector('dt')?.textContent?.trim() ?? '',
      fact.querySelector('dd')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
    ]);

  it('tells what a project is about in the words of the site, without the ones left empty', async (): Promise<void> => {
    const fixture: ComponentFixture<ArticlePreviewComponent> = await mount(article({ client: '' }));
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Parcours de lecture');
    expect(facts(root)).toEqual([
      ['Rôle', 'Développement'],
      ['Période', '2026'],
      ['Support', 'Web'],
      ['Technologies', 'Angular'],
    ]);
  });

  it('gives an article its category, in the language of the article and not the one of the page', async (): Promise<void> => {
    const fixture: ComponentFixture<ArticlePreviewComponent> = await mount(
      article({
        techs: [],
        taxonomy: { category: { key: 'databases', label: 'Databases' }, tags: [] },
      }),
      'en',
    );
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    expect(root.lang).toBe('en');
    expect(facts(root)).toEqual([['Category', 'Databases']]);
    expect(root.querySelector('nav')?.getAttribute('aria-label')).toBe('Contents');
  });

  it('scrolls to a section and marks it, the address of the page staying the same', async (): Promise<void> => {
    const fixture: ComponentFixture<ArticlePreviewComponent> = await mount(article());
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    const target: HTMLElement | null = root.querySelector<HTMLElement>('#bilan');
    const scrolled: string[] = [];
    // jsdom scrolls nothing.
    if (target) target.scrollIntoView = (): void => void scrolled.push(target.id);
    const link: HTMLAnchorElement | undefined = [
      ...root.querySelectorAll<HTMLAnchorElement>('nav a'),
    ].at(-1);
    expect(link?.getAttribute('href')).toBe('/admin/articles/a/preview#bilan');
    const click: MouseEvent = new MouseEvent('click', { bubbles: true, cancelable: true });
    link?.dispatchEvent(click);
    await fixture.whenStable();
    expect(click.defaultPrevented).toBe(true);
    expect(scrolled).toEqual(['bilan']);
    expect(document.activeElement).toBe(target);
    expect(link?.getAttribute('aria-current')).toBe('location');
  });

  it('sends the links of the article to another tab, an e-mail address excepted', async (): Promise<void> => {
    const fixture: ComponentFixture<ArticlePreviewComponent> = await mount(article());
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    // jsdom follows no link: the page only has to say where this one opens.
    const targets: string[] = [...root.querySelectorAll<HTMLAnchorElement>('article a')].map(
      (anchor: HTMLAnchorElement): string => {
        anchor.click();
        return anchor.target;
      },
    );
    expect(targets).toEqual(['_blank', '']);
  });
});

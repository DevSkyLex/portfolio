import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { SiteContentService } from '@vfortin/content-web-data-access';
import { ArticleHeaderComponent } from '@internal/content-web-feature/lib/ui/components/article-header/article-header.component';

type Publication = NonNullable<ReturnType<SiteContentService['publication']>>;

/** Case study with a site and a technology, without a picture. */
const ARTICLE: Publication = {
  slug: 'portfolio',
  kind: 'project',
  title: 'Portfolio',
  summary: 'Résumé.',
  techs: ['angular'],
  taxonomy: { category: { key: 'projects', label: 'Projets' }, tags: [] },
  cover: null,
  site: { url: 'https://example.test', label: 'example.test' },
} as unknown as Publication;

const COVER: NonNullable<Publication['cover']> = {
  src: '/media/a.webp',
  small: null,
  width: 1600,
  height: 900,
  alt: 'Accueil',
};

/** Renders the header of an article changed by `change`. */
const render = async (
  change: Partial<Publication> = {},
  facts: readonly { label: string; value: string }[] = [{ label: 'Client', value: 'Atelier' }],
): Promise<HTMLElement> => {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture: ComponentFixture<ArticleHeaderComponent> =
    TestBed.createComponent(ArticleHeaderComponent);
  fixture.componentRef.setInput('article', { ...ARTICLE, ...change });
  fixture.componentRef.setInput('lead', 'Intro.');
  fixture.componentRef.setInput('facts', facts);
  fixture.componentRef.setInput('backLabel', 'Tous les projets');
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
};

describe('ArticleHeaderComponent', (): void => {
  it('opens the live site from a link that also names it', async (): Promise<void> => {
    const link: Element | null = (await render()).querySelector('a[href="https://example.test"]');
    expect(link?.textContent.trim()).toBe('Voir le site example.test');
  });

  it('holds the words and the pictures in one panel, then the facts and the technologies', async (): Promise<void> => {
    const root: HTMLElement = await render({ cover: COVER, techs: ['angular', 'typescript'] });
    const panel: Element | null | undefined =
      root.querySelector('h1')?.parentElement?.parentElement;
    expect(panel?.querySelector('p')?.textContent.trim()).toBe('Intro.');
    expect(panel?.querySelector('img')?.getAttribute('alt')).toBe('Accueil');
    expect(
      [...(panel?.nextElementSibling?.children ?? [])].map(
        (fact: Element): (string | undefined)[] =>
          [...fact.children].map((part: Element): string => part.textContent.trim()),
      ),
    ).toEqual([
      ['Client', 'Atelier'],
      ['Technologies', 'Angular, TypeScript'],
    ]);
  });

  it('keeps the smaller size for a title that needs several lines', async (): Promise<void> => {
    const large: string = '@min-[1120px]/page:text-hero';
    expect((await render()).querySelector('h1')?.classList).toContain(large);
    TestBed.resetTestingModule();
    const long: HTMLElement = await render({ title: 'Un titre bien plus long' });
    expect(long.querySelector('h1')?.classList).not.toContain(large);
  });

  it('leaves out what the article does not have', async (): Promise<void> => {
    const root: HTMLElement = await render({ site: null, techs: [] }, []);
    expect(root.querySelector('dl, content-article-cover, a[href^="http"]')).toBeNull();
  });
});

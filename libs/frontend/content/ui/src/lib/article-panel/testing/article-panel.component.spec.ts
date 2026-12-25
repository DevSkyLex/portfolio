import { type ComponentFixture, TestBed } from '@angular/core/testing';
import type { EditorialArticle } from '@vfortin/content-web-model';
import { ArticlePanelComponent } from '@internal/content-web-ui/lib/article-panel/article-panel.component';
import type { ArticleFact } from '@internal/content-web-ui/lib/article-panel/models/article-fact/article-fact.interface';

/** Case study with a site and a technology, without a picture. */
const ARTICLE: EditorialArticle = {
  slug: 'portfolio',
  title: 'Portfolio',
  summary: 'Résumé.',
  techs: ['angular'],
  taxonomy: { category: { key: 'projects', label: 'Projets' }, tags: [] },
  cover: null,
  site: { url: 'https://example.test', label: 'example.test' },
} as unknown as EditorialArticle;

const COVER: NonNullable<EditorialArticle['cover']> = {
  src: '/media/a.webp',
  small: null,
  width: 1600,
  height: 900,
  alt: 'Accueil',
};

const FACT: ArticleFact = { label: 'Client', value: 'Atelier' };

/** Renders the panel of an article changed by `change`. */
const render = async (
  change: Partial<EditorialArticle> = {},
  facts: readonly ArticleFact[] = [FACT],
): Promise<HTMLElement> => {
  TestBed.resetTestingModule();
  const fixture: ComponentFixture<ArticlePanelComponent> =
    TestBed.createComponent(ArticlePanelComponent);
  fixture.componentRef.setInput('article', { ...ARTICLE, ...change });
  fixture.componentRef.setInput('lead', 'Intro.');
  fixture.componentRef.setInput('facts', facts);
  fixture.componentRef.setInput('visitLabel', 'Visit the site');
  fixture.componentRef.setInput('techsLabel', 'Technologies');
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
};

describe('ArticlePanelComponent', (): void => {
  it('opens the live site from a link that also names it, in the words of the page', async (): Promise<void> => {
    const link: Element | null = (await render()).querySelector('a[href="https://example.test"]');
    expect(link?.textContent.trim()).toBe('Visit the site example.test');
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
      ['Technologies', 'AngularTypeScript'],
    ]);
    // The ground and the light of the other tiles of the site.
    expect(panel?.getAttribute('data-slot')).toBe('tile');
  });

  it('names a technology once, after its logo, and a tag as the owner does', async (): Promise<void> => {
    const root: HTMLElement = await render({
      techs: ['angular'],
      taxonomy: {
        category: { key: 'projects', label: 'Projets' },
        tags: [
          { key: 'accessibility', label: 'Accessibilité' },
          { key: 'angular', label: 'angular' },
        ],
      },
    });
    const names: HTMLElement[] = [
      ...root.querySelectorAll<HTMLElement>('content-tech-list li[data-tech]'),
    ];
    expect(names.map((name: HTMLElement): string => name.textContent.trim())).toEqual([
      'Accessibilité',
      'Angular',
    ]);
  });

  it('keeps the smaller size for a title that needs several lines', async (): Promise<void> => {
    const large: string = '@min-[70rem]/page:text-hero';
    expect((await render()).querySelector('h1')?.classList).toContain(large);
    const long: HTMLElement = await render({ title: 'Un titre bien plus long' });
    expect(long.querySelector('h1')?.classList).not.toContain(large);
  });

  it('starts every value after the longest label on a phone, where the size of the text is the reader’s', async (): Promise<void> => {
    const list: HTMLElement | null = (await render()).querySelector('dl');
    expect(list?.classList).toContain('grid-cols-[max-content_minmax(0,1fr)]');
    const rows: Element[] = [...(list?.children ?? [])];
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row.classList).toContain('col-span-2');
      expect(row.classList).toContain('grid-cols-subgrid');
      // An enlarged or spaced text leaves no room beside the label: the value goes under it.
      expect(row.classList).toContain('in-[[data-text],[data-spacing]]:@max-[26rem]/page:block');
    }
    expect(list?.classList).toContain(
      'in-[[data-text],[data-spacing]]:@max-[26rem]/page:grid-cols-[minmax(0,1fr)]',
    );
    // The facts share a row from 640 px, the technologies have their own.
    expect(rows[0]?.classList).toContain('@min-[40rem]/page:col-auto');
    expect(rows[1]?.classList).toContain('@min-[40rem]/page:col-span-full');
  });

  it('leaves the rest of the row to the technologies when the facts are few', async (): Promise<void> => {
    const shared: string = '@min-[40rem]/page:grid-cols-[fit-content(210px)_repeat(3,auto)]';
    expect((await render()).querySelector('dl')?.classList).not.toContain(shared);
    const facts: readonly ArticleFact[] = ['Rôle', 'Client', 'Période'].map(
      (label: string): ArticleFact => ({ ...FACT, label }),
    );
    expect((await render({}, facts)).querySelector('dl')?.classList).toContain(shared);
  });

  it('leaves out what the article does not have', async (): Promise<void> => {
    const root: HTMLElement = await render({ site: null, techs: [] }, []);
    expect(root.querySelector('dl, content-article-cover, a[href^="http"]')).toBeNull();
  });
});

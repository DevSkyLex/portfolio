import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { SiteContentService } from '@vfortin/content-web-data-access';
import { ArticleHeaderComponent } from '@internal/content-web-feature/lib/ui/components/article-header/article-header.component';

/** Case study with a site and a technology, without a picture. */
const ARTICLE: NonNullable<ReturnType<SiteContentService['publication']>> = {
  slug: 'portfolio',
  kind: 'project',
  title: 'Portfolio',
  summary: 'Résumé.',
  techs: ['angular'],
  taxonomy: { category: { key: 'projects', label: 'Projets' }, tags: [] },
  cover: null,
  site: { url: 'https://example.test', label: 'example.test' },
} as unknown as NonNullable<ReturnType<SiteContentService['publication']>>;

describe('ArticleHeaderComponent', (): void => {
  it('gives the way back to the list, then the panel with the words of the site', async (): Promise<void> => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture: ComponentFixture<ArticleHeaderComponent> =
      TestBed.createComponent(ArticleHeaderComponent);
    fixture.componentRef.setInput('article', ARTICLE);
    fixture.componentRef.setInput('lead', 'Intro.');
    fixture.componentRef.setInput('facts', [{ label: 'Client', value: 'Atelier' }]);
    fixture.componentRef.setInput('backLabel', 'Tous les projets');
    fixture.componentRef.setInput('backQueryParams', { category: 'projects' });
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    const links: HTMLAnchorElement[] = [...root.querySelectorAll('a')];
    expect(
      links.map((link: HTMLAnchorElement): (string | null)[] => [
        link.getAttribute('href'),
        link.textContent.trim(),
      ]),
    ).toEqual([
      ['/articles?category=projects', 'Tous les projets'],
      ['https://example.test', 'Voir le site example.test'],
    ]);
    expect(root.querySelector('h1')?.textContent.trim()).toBe('Portfolio');
    expect(
      [...root.querySelectorAll('dt')].map((term: Element): string => term.textContent),
    ).toEqual(['Client', 'Technologies']);
  });
});

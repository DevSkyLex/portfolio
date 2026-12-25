import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { SearchResultComponent } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/components/search-result/search-result.component';

/**
 * Function open
 *
 * @description
 * Renders a result.
 *
 * @param {string} path - Path of the page.
 * @param {string} description - Its description.
 * @param {'fr' | 'en'} [locale='fr'] - Its language.
 *
 * @returns {Promise<(slot: string) => string | undefined>} Reads a part of it.
 */
async function open(
  path: string,
  description: string,
  locale: 'fr' | 'en' = 'fr',
): Promise<(slot: string) => string | undefined> {
  const fixture: ComponentFixture<SearchResultComponent> =
    TestBed.createComponent(SearchResultComponent);
  fixture.componentRef.setInput('captionId', 'result');
  fixture.componentRef.setInput('title', 'Mentions légales');
  fixture.componentRef.setInput('path', path);
  fixture.componentRef.setInput('description', description);
  fixture.componentRef.setInput('locale', locale);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement as HTMLElement;
  return (slot: string): string | undefined =>
    root.querySelector(`[data-slot="search-result-${slot}"]`)?.textContent?.trim();
}

describe('SearchResultComponent', (): void => {
  it('writes the address as a search engine does, in the language of the page', async (): Promise<void> => {
    const page: (slot: string) => string | undefined = await open('/legal-notice', 'Éditeur.');
    expect(page('address')).toMatch(/^\S+ › fr › legal-notice$/);
    expect(page('title')).toBe('Mentions légales');
    expect(page('description')).toBe('Éditeur.');
    const home: (slot: string) => string | undefined = await open('', 'Editor.', 'en');
    expect(home('address')).toMatch(/^\S+ › en$/);
  });

  it('cuts a long description at the end of a word', async (): Promise<void> => {
    const result: (slot: string) => string | undefined = await open('', 'Portfolio, '.repeat(30));
    const text: string = result('description') ?? '';
    expect(text).toMatch(/^(Portfolio, )+Portfolio …$/);
    expect(text.length).toBeLessThan('Portfolio, '.repeat(30).length);
  });
});

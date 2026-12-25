import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ContentPageHeroComponent } from '@internal/content-web-feature/lib/ui/components/content-page-hero/content-page-hero.component';

/**
 * Function render
 *
 * @description
 * Renders the heading of a list page and returns its title element.
 *
 * @param {string | null} ownerTitle - Title that the owner wrote, or `null`.
 */
async function render(ownerTitle: string | null): Promise<HTMLHeadingElement> {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture: ComponentFixture<ContentPageHeroComponent> =
    TestBed.createComponent(ContentPageHeroComponent);
  fixture.componentRef.setInput('title', 'Articles');
  fixture.componentRef.setInput('ownerTitle', ownerTitle);
  fixture.componentRef.setInput('backLink', '/');
  fixture.componentRef.setInput('backLabel', 'Accueil');
  await fixture.whenStable();
  const title: HTMLHeadingElement | null = (
    fixture.nativeElement as HTMLElement
  ).querySelector<HTMLHeadingElement>('h1');
  if (title === null) throw new Error('The page has no title');
  return title;
}

describe('ContentPageHeroComponent', (): void => {
  it('keeps the title of the site, as it is styled without an owner', async (): Promise<void> => {
    const title: HTMLHeadingElement = await render(null);
    expect(title.textContent.trim()).toBe('Articles');
    expect(title.classList.contains('wrap-break-word')).toBe(false);
    expect(title.classList.contains('w-full')).toBe(false);
  });

  it('shows the title of the owner instead, whose long words can break', async (): Promise<void> => {
    const title: HTMLHeadingElement = await render('Que lire ici ?');
    // Bound to its word, so that no line starts with the question mark.
    expect(title.textContent.trim()).toBe('Que lire ici\u00a0?');
    expect(title.classList.contains('wrap-break-word')).toBe(true);
    expect(title.classList.contains('w-full')).toBe(true);
    expect(title.classList.contains('text-hero')).toBe(true);
  });
});

import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CreateShortcutsComponent } from '@internal/content-web-feature-admin/lib/ui/components/create-shortcuts/create-shortcuts.component';

describe('CreateShortcutsComponent', (): void => {
  it('opens a new entry of each section, its key left to the eye', async (): Promise<void> => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture: ComponentFixture<CreateShortcutsComponent> =
      TestBed.createComponent(CreateShortcutsComponent);
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    const links: HTMLAnchorElement[] = [...host.querySelectorAll<HTMLAnchorElement>('li > a')];
    expect(
      links.map((link: HTMLAnchorElement): (string | null | undefined)[] => [
        link.textContent?.trim(),
        link.getAttribute('href'),
      ]),
    ).toEqual([
      ['Article', '/admin/articles/new'],
      ['Expérience', '/admin/experiences/new'],
      ['Formation', '/admin/education/new'],
      ['Question', '/admin/faq/new'],
    ]);
    // The word names the link; the key beside it is decorative.
    for (const link of links) {
      expect(link.querySelectorAll('ui-key')).toHaveLength(1);
      expect(link.querySelector('ui-key')?.getAttribute('aria-hidden')).toBe('true');
    }
  });
});

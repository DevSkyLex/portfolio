import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { ProjectStatusComponent } from '@internal/content-web-feature-admin/lib/ui/components/project-status/project-status.component';

/**
 * Function render
 *
 * @description
 * Renders the status of an article.
 *
 * @param {'draft' | 'published'} status - Publication status.
 * @param {string} missing - Names of the fields to complete.
 * @returns {Promise<HTMLElement>} Host element.
 */
async function render(status: 'draft' | 'published', missing: string = ''): Promise<HTMLElement> {
  const fixture: ComponentFixture<ProjectStatusComponent> =
    TestBed.createComponent(ProjectStatusComponent);
  fixture.componentRef.setInput('status', status);
  fixture.componentRef.setInput('missing', missing);
  await fixture.whenStable();
  return fixture.nativeElement;
}

describe('ProjectStatusComponent', (): void => {
  it('words the status after a dot, without frame', async (): Promise<void> => {
    const published: HTMLElement = await render('published');
    const badge: HTMLElement | null = published.querySelector('[data-slot="badge"]');
    expect(published.textContent?.trim()).toBe('Publié');
    expect(badge?.dataset['variant']).toBe('success');
    expect(badge?.classList).not.toContain('border-border');
    expect((await render('draft')).textContent?.trim()).toBe('Brouillon');
  });

  it('adds « À compléter », which names the missing fields on keyboard focus', async (): Promise<void> => {
    const draft: HTMLElement = await render('draft', 'Titre (anglais)');
    const warning: HTMLElement | null = draft.querySelector('[data-slot="project-incomplete"]');
    expect(warning?.textContent?.trim()).toBe('À compléter');
    expect(warning?.tabIndex).toBe(0);
    warning?.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    await new Promise((resolve: (value: unknown) => void): unknown => setTimeout(resolve, 20));
    expect(document.querySelector('[role="tooltip"]')?.textContent?.trim()).toBe('Titre (anglais)');
  });
});

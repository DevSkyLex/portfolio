import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminAuthLayoutComponent } from '@internal/web-shell/lib/admin/layouts/admin-auth-layout/admin-auth-layout.component';

describe('AdminAuthLayoutComponent', (): void => {
  it('shows the site mark and the owner name above the routed page', async (): Promise<void> => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture: ComponentFixture<AdminAuthLayoutComponent> =
      TestBed.createComponent(AdminAuthLayoutComponent);
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    const brand: HTMLElement | null = host.querySelector('[data-slot="admin-auth-brand"]');
    expect(brand?.textContent?.trim()).toBe('Valentin Fortin');
    // A landmark of its own (banner): the name is outside the `main` of the routed page.
    expect(brand?.tagName).toBe('HEADER');
    expect(brand?.querySelector('app-site-logo')?.getAttribute('aria-hidden')).toBe('true');
    // The disc keeps 4 px inside its box: drawn on the start edge of the page under it.
    expect(brand?.classList).toContain('-ms-1');
    expect(brand?.querySelector('app-site-logo')?.classList).toContain('size-7');
    // One centred column; the empty outlet takes no row of it.
    expect(host.classList).toContain('justify-center');
    expect(
      host.querySelector('[data-slot="admin-auth-brand"] + router-outlet')?.classList,
    ).toContain('hidden');
  });

  it('marks the document while mounted, without the scrollbar gutter that shifts the form', async (): Promise<void> => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture: ComponentFixture<AdminAuthLayoutComponent> =
      TestBed.createComponent(AdminAuthLayoutComponent);
    await fixture.whenStable();
    expect(document.documentElement.hasAttribute('data-admin')).toBe(true);
    fixture.destroy();
    expect(document.documentElement.hasAttribute('data-admin')).toBe(false);
  });
});

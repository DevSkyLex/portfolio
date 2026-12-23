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
    expect(brand?.querySelector('app-site-logo')?.getAttribute('aria-hidden')).toBe('true');
    // 16 px, the 4 px of the row and the 4 px the disc keeps inside its box: drawn 24 px from the edge.
    expect(brand?.classList).toContain('left-4');
    expect(brand?.classList).toContain('px-1');
    expect(brand?.querySelector('app-site-logo')?.classList).toContain('size-7');
    expect(host.querySelector('router-outlet')).not.toBeNull();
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

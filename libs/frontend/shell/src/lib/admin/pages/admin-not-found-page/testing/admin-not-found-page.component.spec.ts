import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter, type Route } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ADMIN_PROTECTED_ROUTES } from '@internal/web-shell/lib/admin/admin-protected.routes';
import { AdminNotFoundPageComponent } from '@internal/web-shell/lib/admin/pages/admin-not-found-page/admin-not-found-page.component';

/** Page of the site, where the router would look for the address next. */
@Component({ template: '' })
class SitePageComponent {}

describe('AdminNotFoundPageComponent', (): void => {
  it('answers an unknown address of the administration, instead of the site', async (): Promise<void> => {
    const unknown: Route | undefined = ADMIN_PROTECTED_ROUTES[0]?.children?.at(-1);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'admin', children: unknown ? [unknown] : [] },
          { path: '**', component: SitePageComponent },
        ]),
      ],
    });
    const harness: RouterTestingHarness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin/nothing/here', AdminNotFoundPageComponent);
    const page: HTMLElement | null = harness.routeNativeElement;
    expect(page?.querySelector('h1')?.textContent).toBe('Page introuvable');
    expect(page?.querySelector('a')?.getAttribute('href')).toBe('/admin/dashboard');
    expect(TestBed.inject<Title>(Title).getTitle()).toBe('Page introuvable — Administration');
    expect(TestBed.inject<Router>(Router).url).toBe('/admin/nothing/here');
  });
});

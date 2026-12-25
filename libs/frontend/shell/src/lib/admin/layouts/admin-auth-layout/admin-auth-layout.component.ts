import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ADMIN_DOCUMENT_ATTRIBUTE } from '@internal/web-shell/lib/admin/layouts/admin-layout/constants/admin-breakpoint.constants';
import { SiteLogoComponent } from '@internal/web-shell/lib/layout/site-layout/components/site-logo/site-logo.component';

/**
 * Component AdminAuthLayoutComponent
 * @class AdminAuthLayoutComponent
 *
 * @description
 * Frame of the admin pages rendered without the administration layout (the login and the OAuth
 * consent, D45): the site mark and the owner's name, as at the head of the sidebar, above the tile of
 * the routed page, both in the middle of the window. The identity feature cannot reach the shell's
 * logo, so the shell lays it above the pages.
 *
 * One column holds both: the routed page gives its width, and the mark stands on its start edge. A page
 * taller than the window starts at its top and scrolls (`safe`).
 *
 * While mounted it marks `<html>` with `data-admin`, like the administration layout: the document's
 * stable scrollbar gutter would shift the centred tile 5 to 10 px to the left.
 */
@Component({
  selector: 'app-admin-auth-layout',
  imports: [RouterOutlet, SiteLogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'grid min-h-dvh grid-cols-[auto] content-center-safe justify-center gap-5 bg-surface px-4 py-10',
  },
  template: `
    <header class="-ms-1 flex items-center gap-2.5" data-slot="admin-auth-brand">
      <app-site-logo class="size-7" />
      <span class="text-base/5 font-semibold whitespace-nowrap text-fg">Valentin Fortin</span>
    </header>
    <router-outlet class="hidden" />
  `,
})
export class AdminAuthLayoutComponent {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Marks the administration's document until the layout is destroyed.
   */
  public constructor() {
    const root: HTMLElement = inject<Document>(DOCUMENT).documentElement;
    root.setAttribute(ADMIN_DOCUMENT_ATTRIBUTE, '');
    inject<DestroyRef>(DestroyRef).onDestroy((): void =>
      root.removeAttribute(ADMIN_DOCUMENT_ATTRIBUTE),
    );
  }
  // #endregion
}

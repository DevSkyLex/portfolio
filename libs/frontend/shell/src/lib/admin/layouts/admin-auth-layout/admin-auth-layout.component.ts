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
 * consent, D45): the site mark and the owner's name in the top-left corner, like the sidebar head,
 * above the routed page. The identity feature cannot reach the shell's logo, so the shell lays it
 * around the pages; the corner stays free for the page's own links on the right.
 *
 * The disc of the mark sits 4 px inside its box: from a 16 px offset it is drawn 24 px from the edge,
 * level with the page's fields on a phone.
 *
 * While mounted it marks `<html>` with `data-admin`, like the administration layout: the document's
 * stable scrollbar gutter would shift the centred form and the corner link 5 to 10 px to the left.
 */
@Component({
  selector: 'app-admin-auth-layout',
  imports: [RouterOutlet, SiteLogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block min-h-dvh' },
  template: `
    <div
      class="absolute top-5 left-4 z-10 flex h-8 items-center gap-2.5 px-1"
      data-slot="admin-auth-brand"
    >
      <app-site-logo class="size-7" />
      <span class="text-[14px] font-semibold whitespace-nowrap text-fg">Valentin Fortin</span>
    </div>
    <router-outlet />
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

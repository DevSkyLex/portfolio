import type { Routes } from '@angular/router';
import { leaveProjectEditor } from '@internal/content-web-feature-admin/lib/http/guards/leave-project-editor/leave-project-editor.guard';

/**
 * Configuration ADMIN_SITE_ROUTES
 *
 * @description
 * « Site » administration, mounted by the shell under `/admin/site`: the lazy page of the texts and
 * sections of the public site, deferring leaving to it (`canLeave`).
 */
export const ADMIN_SITE_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('@internal/content-web-feature-admin/lib/ui/pages/admin-site-page/admin-site-page.component').then(
        (m) => m.AdminSitePageComponent,
      ),
    canDeactivate: [leaveProjectEditor],
    title: $localize`:@@admin.site.routeTitle:Site — Administration`,
  },
];

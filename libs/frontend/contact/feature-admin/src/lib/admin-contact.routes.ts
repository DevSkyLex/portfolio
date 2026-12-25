import type { Routes } from '@angular/router';
import { leaveMailPage } from '@internal/contact-web-feature-admin/lib/http/guards/leave-mail-page/leave-mail-page.guard';

/**
 * Constant ADMIN_CONTACT_ROUTES
 *
 * @description
 * Child route for the administrator inbox mounted below `/admin/messages`; it asks before a reply being written is
 * left.
 *
 * @type {Routes}
 */
export const ADMIN_CONTACT_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('@internal/contact-web-feature-admin/lib/ui/pages/admin-inbox-page/admin-inbox-page.component').then(
        (m) => m.AdminInboxPageComponent,
      ),
    canDeactivate: [leaveMailPage],
    title: $localize`:@@admin.inbox.routeTitle:Messages — Administration`,
  },
];

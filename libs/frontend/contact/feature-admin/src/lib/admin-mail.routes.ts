import type { Routes } from '@angular/router';
import { leaveMailPage } from '@internal/contact-web-feature-admin/lib/http/guards/leave-mail-page/leave-mail-page.guard';

/**
 * Constant ADMIN_MAIL_ROUTES
 *
 * @description
 * « Mails » administration, mounted by the shell under `/admin/mails`: the settings with the list of the templates, then
 * the page that writes one (`templates/:id`, or `templates/new` for one that is not saved yet), whose one route keeps the
 * page when the first save of a template changes the address (`savedId`).
 *
 * @type {Routes}
 */
export const ADMIN_MAIL_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('@internal/contact-web-feature-admin/lib/ui/pages/admin-mails-page/admin-mails-page.component').then(
        (m) => m.AdminMailsPageComponent,
      ),
    title: $localize`:@@admin.mails.routeTitle:Mails — Administration`,
  },
  // The parent address of a template, that the link of a missing one goes to.
  { path: 'templates', pathMatch: 'full', redirectTo: '' },
  {
    path: 'templates/:id',
    loadComponent: () =>
      import('@internal/contact-web-feature-admin/lib/ui/pages/admin-mail-template-page/admin-mail-template-page.component').then(
        (m) => m.AdminMailTemplatePageComponent,
      ),
    canDeactivate: [leaveMailPage],
    title: $localize`:@@admin.mails.template.routeTitle:Modèle — Mails — Administration`,
  },
];

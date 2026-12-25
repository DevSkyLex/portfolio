import type { Routes } from '@angular/router';
import { leaveProjectEditor } from '@internal/content-web-feature-admin/lib/http/guards/leave-project-editor/leave-project-editor.guard';
import { faqDocumentTitle } from '@internal/content-web-feature-admin/lib/utils/faq-document-title/faq-document-title.utils';

/**
 * Configuration ADMIN_FAQ_ROUTES
 *
 * @description
 * « FAQ » administration, mounted by the shell under `/admin/faq`: lazy list and editor (`:id`, or `new` for a
 * question that is not saved yet) pages. The editor defers leaving to the page (`canLeave`), and its one route keeps the
 * page when the first save of a question changes the address (`savedId`).
 */
export const ADMIN_FAQ_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('@internal/content-web-feature-admin/lib/ui/pages/admin-faq-page/admin-faq-page.component').then(
        (m) => m.AdminFaqPageComponent,
      ),
    title: faqDocumentTitle(),
  },
  {
    path: ':id',
    loadComponent: () =>
      import('@internal/content-web-feature-admin/lib/ui/pages/admin-faq-edit-page/admin-faq-edit-page.component').then(
        (m) => m.AdminFaqEditPageComponent,
      ),
    canDeactivate: [leaveProjectEditor],
    title: faqDocumentTitle(),
  },
];

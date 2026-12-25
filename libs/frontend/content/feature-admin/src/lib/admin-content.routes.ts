import type { Routes } from '@angular/router';
import { leaveProjectEditor } from '@internal/content-web-feature-admin/lib/http/guards/leave-project-editor/leave-project-editor.guard';

/**
 * Configuration ADMIN_CONTENT_ROUTES
 *
 * @description
 * Lazy list, editor (`:id`, or `new` for an article that is not saved yet) and preview (`:id/preview`) pages. The editor
 * protects its draft, and its one route keeps the page when the first save of an article changes the address (`savedId`).
 */
export const ADMIN_CONTENT_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('@internal/content-web-feature-admin/lib/ui/pages/admin-projects-page/admin-projects-page.component').then(
        (m) => m.AdminProjectsPageComponent,
      ),
    title: $localize`:@@admin.articles.routeTitle:Articles — Administration`,
  },
  {
    path: ':id',
    loadComponent: () =>
      import('@internal/content-web-feature-admin/lib/ui/pages/admin-project-edit-page/admin-project-edit-page.component').then(
        (m) => m.AdminProjectEditPageComponent,
      ),
    canDeactivate: [leaveProjectEditor],
    title: $localize`:@@admin.article.routeTitle:Article — Administration`,
  },
  {
    path: ':id/preview',
    loadComponent: () =>
      import('@internal/content-web-feature-admin/lib/ui/pages/admin-article-preview-page/admin-article-preview-page.component').then(
        (m) => m.AdminArticlePreviewPageComponent,
      ),
    title: $localize`:@@admin.article.preview.routeTitle:Aperçu — Articles — Administration`,
  },
];

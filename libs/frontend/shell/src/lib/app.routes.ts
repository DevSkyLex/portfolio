import { inject } from '@angular/core';
import type { Routes } from '@angular/router';
import { CONTENT_ROUTES } from '@vfortin/content-web-feature';
import { LEGAL_ROUTES } from '@vfortin/legal-web-feature';
import { AdminStylesheetService } from '@internal/web-shell/lib/admin-stylesheet/admin-stylesheet.service';
import { SiteLayoutComponent } from '@internal/web-shell/lib/layout/site-layout/site-layout.component';
import { ErrorPageComponent } from '@internal/web-shell/lib/pages/error-page/error-page.component';
import { MaintenancePageComponent } from '@internal/web-shell/lib/pages/maintenance-page/maintenance-page.component';
import { maintenanceGuard } from '@internal/web-shell/lib/http/guards/maintenance/maintenance.guard';
import { HomePageComponent } from '@internal/web-shell/lib/pages/home-page/home-page.component';
import { publicContentGuard } from '@internal/web-shell/lib/http/guards/public-content/public-content.guard';
import { siteTintGuard } from '@internal/web-shell/lib/http/guards/site-tint/site-tint.guard';
import {
  provideCookiePreferences,
  provideLegalDocuments,
  provideLegalMetadata,
} from '@internal/web-shell/lib/providers/legal-documents/legal-documents.provider';

/**
 * Constant APP_ROUTES
 *
 * @description
 * Mounts the lazy admin area and public site layout, including content and legal routes plus error
 * and not-found pages. The home, content and legal pages read the snapshot, so they wait for it
 * (`publicContentGuard`); the legal pages read their documents through `LEGAL_DOCUMENTS`, bound
 * here to the snapshot. The admin area loads its own stylesheet alongside its routes and resolves once
 * both are ready (D31). The wildcard error route renders a real HTTP 404 during SSR. While the
 * maintenance mode is on, the maintenance route, matched after the admin area and before the site
 * layout, answers every public URL (HTTP 503) and leaves the admin reachable to switch it off.
 *
 * No public route has a title: the router writes it after the page is activated, over the one of the owner. Each
 * public page writes its own, with the rest of its metadata (D42); the admin routes keep theirs.
 *
 * @type {Routes}
 */
export const APP_ROUTES: Routes = [
  {
    path: 'admin',
    canActivate: [siteTintGuard],
    loadChildren: () =>
      Promise.all([
        import('@internal/web-shell/lib/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
        inject<AdminStylesheetService>(AdminStylesheetService).load(),
      ]).then(([routes]) => routes),
  },
  {
    path: '**',
    canMatch: [maintenanceGuard],
    canActivate: [siteTintGuard],
    component: MaintenancePageComponent,
  },
  {
    path: '',
    component: SiteLayoutComponent,
    canActivate: [siteTintGuard],
    // The content may come back while the reader moves in the site: the colour then comes from it.
    runGuardsAndResolvers: 'always',
    children: [
      {
        path: '',
        canActivate: [publicContentGuard],
        children: [
          { path: '', pathMatch: 'full', component: HomePageComponent },
          ...CONTENT_ROUTES,
          {
            path: '',
            providers: [
              provideLegalDocuments(),
              provideCookiePreferences(),
              provideLegalMetadata(),
            ],
            children: LEGAL_ROUTES,
          },
        ],
      },
      { path: 'error/:code', component: ErrorPageComponent, data: { footer: 'minimal' } },
      // The error page also sets the SSR response status, preserving the requested unknown URL.
      { path: '**', component: ErrorPageComponent, data: { footer: 'minimal' } },
    ],
  },
];

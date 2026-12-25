import type { Routes } from '@angular/router';
import { leaveProjectEditor } from '@internal/content-web-feature-admin/lib/http/guards/leave-project-editor/leave-project-editor.guard';

/**
 * Configuration ADMIN_SKILLS_ROUTES
 *
 * @description
 * « Ce que je fais » administration, mounted by the shell under `/admin/skills`: the lazy page of
 * the skill groups, deferring leaving to it (`canLeave`).
 */
export const ADMIN_SKILLS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('@internal/content-web-feature-admin/lib/ui/pages/admin-skills-page/admin-skills-page.component').then(
        (m) => m.AdminSkillsPageComponent,
      ),
    canDeactivate: [leaveProjectEditor],
    title: $localize`:@@admin.skills.routeTitle:Ce que je fais — Administration`,
  },
];

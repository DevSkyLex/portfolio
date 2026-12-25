import type { AdminProject } from '@vfortin/content-web-data-access/admin';

/**
 * Constant COLLATOR
 *
 * @description
 * French collator of the title tie-break: it compares the French titles, whatever the admin's
 * language, as the public French site orders them.
 */
const COLLATOR: Intl.Collator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });

/**
 * Function orderProjects
 *
 * @description
 * Stored order of the publications: by position, then by French title. The site and the table then
 * list the articles before the projects (`siteOrder`).
 *
 * @param {readonly AdminProject[]} projects - Loaded projects.
 *
 * @returns {AdminProject[]} Ordered copy.
 */
export function orderProjects(projects: readonly AdminProject[]): AdminProject[] {
  return [...projects].sort(
    (a: AdminProject, b: AdminProject): number =>
      a.position - b.position || COLLATOR.compare(a.title.fr, b.title.fr),
  );
}

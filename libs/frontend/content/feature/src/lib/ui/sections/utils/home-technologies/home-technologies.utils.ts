import type { SiteContentService } from '@vfortin/content-web-data-access';
import { technologyRows } from '@vfortin/content-web-ui';

/**
 * Function homeTechnologies
 *
 * @description
 * Technologies of the home page: the skills of the administration, or those of the projects while it
 * holds none.
 *
 * @param {SiteContentService} content - Content of the active locale.
 *
 * @returns {ReturnType<SiteContentService['skills']>} Rows by domain.
 */
export function homeTechnologies(
  content: SiteContentService,
): ReturnType<SiteContentService['skills']> {
  const skills: ReturnType<SiteContentService['skills']> = content.skills();
  return skills.length > 0 ? skills : technologyRows(content.projects());
}

import type { SiteContentService } from '@vfortin/content-web-data-access';

/** Project as the public content projection exposes it. */
type HomeProject = ReturnType<SiteContentService['otherProjects']>[number];

/**
 * Function homeProjects
 *
 * @description
 * Projects in the order of the home page: the featured one, then the others as published.
 *
 * @param {SiteContentService} content - Content of the active locale.
 *
 * @returns {readonly HomeProject[]} Every published project, once.
 */
export function homeProjects(content: SiteContentService): readonly HomeProject[] {
  const featured: HomeProject | null = content.featuredProject();
  return [...(featured ? [featured] : []), ...content.otherProjects()];
}

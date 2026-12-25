import type { ProjectSummary } from '@vfortin/content-web-model';
import type { TechDomain } from '@internal/content-web-ui/lib/tech/models/tech-domain/tech-domain.type';
import { hasTechLogo } from '@internal/content-web-ui/lib/tech/utils/has-tech-logo/has-tech-logo.utils';
import { techDomain } from '@internal/content-web-ui/lib/tech/utils/tech-domain/tech-domain.utils';
import { techKey } from '@internal/content-web-ui/lib/tech/utils/tech-key/tech-key.utils';

/**
 * Function projectTechs
 *
 * @description
 * Technology keys of a publication, in the order it lists them: its tags, then the keys of older snapshots.
 *
 * @param {ProjectSummary} project - Publication to read.
 *
 * @returns {string[]} Distinct canonical keys.
 */
export function projectTechs(project: ProjectSummary): string[] {
  return [
    ...new Set(
      [...(project.taxonomy?.tags ?? []).map((tag): string => tag.key), ...project.techs].map(
        techKey,
      ),
    ),
  ];
}

/**
 * Function projectStack
 *
 * @description
 * One technology for each side of a project, the first it lists, for the short line of its card: what its
 * user holds first (the web interface, the mobile application), then the API and the database. A tool
 * completes a shorter line, provided it has a logo like the others.
 *
 * @param {ProjectSummary} project - Publication to read.
 *
 * @returns {string[]} At most four technology keys.
 */
export function projectStack(project: ProjectSummary): string[] {
  const keys: string[] = projectTechs(project);
  const sides: string[] = (['interface', 'mobile', 'api', 'database'] as const).flatMap(
    (domain: TechDomain): string[] =>
      keys.filter((key: string): boolean => techDomain(key) === domain).slice(0, 1),
  );
  const tools: string[] = keys.filter(
    (key: string): boolean => techDomain(key) === 'tools' && hasTechLogo(key),
  );
  return sides.length < 4 ? [...sides, ...tools.slice(0, 1)] : sides;
}

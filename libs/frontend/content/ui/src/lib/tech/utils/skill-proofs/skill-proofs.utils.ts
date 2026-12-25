import type { ProjectSummary, SkillColumn } from '@vfortin/content-web-model';
import { projectTechs } from '@internal/content-web-ui/lib/tech/utils/project-techs/project-techs.utils';
import { techKey } from '@internal/content-web-ui/lib/tech/utils/tech-key/tech-key.utils';

/**
 * Function skillProofs
 *
 * @description
 * Project that shows each column at work: the first one, in the order given, that carries the column. Carrying it
 * takes at least half as many of its technologies as the project that uses the most: one technology in
 * common, a container for example, would lead to a case study that says nothing of the work. A project
 * proves a second column only when no other carries it, and then the one that uses the most is chosen.
 *
 * @param {readonly SkillColumn[]} rows - Columns of the skills section.
 * @param {readonly ProjectSummary[]} projects - Published projects, in the order of preference.
 *
 * @returns {Map<string, ProjectSummary>} Project of each column by its id; a column that no project uses is left out.
 */
export function skillProofs(
  rows: readonly SkillColumn[],
  projects: readonly ProjectSummary[],
): Map<string, ProjectSummary> {
  const proofs: Map<string, ProjectSummary> = new Map<string, ProjectSummary>();
  const taken: Set<ProjectSummary> = new Set<ProjectSummary>();
  for (const row of rows) {
    const keys: Set<string> = new Set<string>(row.techs.map((tech): string => techKey(tech.key)));
    const shared = (project: ProjectSummary): number =>
      projectTechs(project).filter((key: string): boolean => keys.has(key)).length;
    const most: number = Math.max(0, ...projects.map(shared));
    if (most === 0) continue;
    const proof: ProjectSummary | undefined =
      projects.find(
        (project: ProjectSummary): boolean => !taken.has(project) && shared(project) * 2 >= most,
      ) ?? projects.find((project: ProjectSummary): boolean => shared(project) === most);
    if (!proof) continue;
    proofs.set(row.id, proof);
    taken.add(proof);
  }
  return proofs;
}

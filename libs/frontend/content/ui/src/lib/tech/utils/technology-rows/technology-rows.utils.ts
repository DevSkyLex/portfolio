import type { ProjectSummary, SkillColumn } from '@vfortin/content-web-model';
import type { TechDomain } from '@internal/content-web-ui/lib/tech/models/tech-domain/tech-domain.type';
import { projectTechs } from '@internal/content-web-ui/lib/tech/utils/project-techs/project-techs.utils';
import { techDomain } from '@internal/content-web-ui/lib/tech/utils/tech-domain/tech-domain.utils';

/** Technologies kept in each group, so that a long tag list stays readable. */
const PER_GROUP: number = 6;

/** What the owner does, in reading order, and the domains whose technologies each group gathers. */
const GROUPS: readonly (Pick<SkillColumn, 'id' | 'domain' | 'usage'> & {
  readonly domains: readonly TechDomain[];
})[] = [
  {
    id: 'interface',
    domain: $localize`:@@skills.interface.title:Interfaces web`,
    usage: $localize`:@@skills.interface.usage:Je conçois et je développe les écrans\u00a0: tableaux de bord, formulaires, pages publiques.`,
    domains: ['interface'],
  },
  {
    id: 'mobile',
    domain: $localize`:@@skills.mobile.title:Applications mobiles`,
    usage: $localize`:@@skills.mobile.usage:Je développe pour Android et iOS à partir d’une seule base de code.`,
    domains: ['mobile'],
  },
  {
    id: 'services',
    domain: $localize`:@@skills.services.title:API et bases de données`,
    usage: $localize`:@@skills.services.usage:J’écris les services derrière l’interface et je modélise leurs données.`,
    domains: ['api', 'database'],
  },
  {
    id: 'tools',
    domain: $localize`:@@skills.tools.title:Tests et outillage`,
    usage: $localize`:@@skills.tools.usage:J’automatise les tests et la vérification de l’accessibilité dans le navigateur.`,
    domains: ['tools'],
  },
];

/** Keeps the first key of each list, then the second ones while there is room, in the order of the lists. */
function spread(lists: readonly (readonly string[])[], count: number): string[] {
  const depth: number = Math.max(0, ...lists.map((list: readonly string[]): number => list.length));
  const picked: Set<string> = new Set<string>();
  for (let rank: number = 0; rank < depth; rank++) {
    for (const list of lists) {
      const key: string | undefined = list[rank];
      if (key !== undefined && picked.size < count) picked.add(key);
    }
  }
  return lists.flat().filter((key: string): boolean => picked.has(key));
}

/**
 * Function technologyRows
 *
 * @description
 * Rows of the skills section when the administration holds no skill: the technologies of the projects,
 * grouped by what the owner does with them, the most used first.
 *
 * @param {readonly ProjectSummary[]} projects - Published projects.
 *
 * @returns {SkillColumn[]} Rows that hold at least one technology.
 */
export function technologyRows(projects: readonly ProjectSummary[]): SkillColumn[] {
  const uses: Map<string, number> = new Map<string, number>();
  for (const key of projects.flatMap(projectTechs)) uses.set(key, (uses.get(key) ?? 0) + 1);
  // The sort is stable: of two technologies used as often, the first one listed comes first.
  const ranked: string[] = [...uses.entries()]
    .sort((a: [string, number], b: [string, number]): number => b[1] - a[1])
    .map(([key]: [string, number]): string => key);
  return GROUPS.map(({ domains, ...row }): SkillColumn => {
    const lists: string[][] = domains.map((domain: TechDomain): string[] =>
      ranked.filter((key: string): boolean => techDomain(key) === domain),
    );
    return {
      ...row,
      techs: spread(lists, PER_GROUP).map((key: string): { key: string; language: null } => ({
        key,
        language: null,
      })),
    };
  }).filter((row: SkillColumn): boolean => row.techs.length > 0);
}

/**
 * Function leadingTechs
 *
 * @description
 * Technologies that sum up the rows in one line, from the interface to the mobile application: the first
 * of each domain, then the second ones while there is room. The rows of the administration may mix
 * domains, so their technologies are sorted again. The derived `tools` row is left out.
 *
 * @param {readonly SkillColumn[]} rows - Rows of the skills section.
 * @param {number} count - Most technologies returned.
 *
 * @returns {string[]} Technology keys.
 */
export function leadingTechs(rows: readonly SkillColumn[], count: number): string[] {
  const keys: string[] = rows
    .filter((row: SkillColumn): boolean => row.id !== 'tools')
    .flatMap((row: SkillColumn): string[] => row.techs.map((tech): string => tech.key));
  return spread(
    (['interface', 'api', 'database', 'mobile', 'tools'] as const).map(
      (domain: TechDomain): string[] => [
        ...new Set<string>(keys.filter((key: string): boolean => techDomain(key) === domain)),
      ],
    ),
    count,
  );
}

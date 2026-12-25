import type { ProjectSummary, SkillColumn } from '@vfortin/content-web-model';
import {
  leadingTechs,
  technologyRows,
} from '@internal/content-web-ui/lib/tech/utils/technology-rows/technology-rows.utils';

/** Builds a project that only carries technologies. */
function project(techs: readonly string[]): ProjectSummary {
  return {
    slug: techs.join('-'),
    title: 'Atlas',
    summary: '',
    periodLabel: '',
    techs,
    featured: false,
    cover: null,
  };
}

const PROJECTS: readonly ProjectSummary[] = [
  project(['flutter', 'supabase', 'postgresql']),
  project(['angular', 'typescript', 'symfony', 'php', 'postgresql']),
  project(['angular', 'nx', 'nestjs', 'postgresql']),
  project(['angular', 'typescript', 'nestjs', 'docker']),
];

/** Keys of each row, by the id of the row. */
function keys(rows: readonly SkillColumn[]): Record<string, string[]> {
  return Object.fromEntries(rows.map((row) => [row.id, row.techs.map((tech) => tech.key)]));
}

describe('technologyRows', (): void => {
  it('groups the technologies of the projects by what the owner does, the most used first', (): void => {
    expect(Object.entries(keys(technologyRows(PROJECTS)))).toEqual([
      ['interface', ['angular', 'typescript']],
      ['mobile', ['flutter']],
      ['services', ['nestjs', 'symfony', 'php', 'postgresql', 'supabase']],
      ['tools', ['nx', 'docker']],
    ]);
  });

  it('names each group and says what it covers', (): void => {
    expect(technologyRows(PROJECTS).map((row: SkillColumn): string => row.domain)).toEqual([
      'Interfaces web',
      'Applications mobiles',
      'API et bases de données',
      'Tests et outillage',
    ]);
    expect(technologyRows(PROJECTS).every((row: SkillColumn): boolean => row.usage !== '')).toBe(
      true,
    );
  });

  it('keeps six technologies of a group, the databases beside a long list of services', (): void => {
    expect(
      keys(
        technologyRows([
          project([
            ...['nestjs', 'symfony', 'php', 'python', 'django', 'go', 'java'],
            ...['postgresql', 'redis'],
          ]),
        ]),
      ),
    ).toEqual({ services: ['nestjs', 'symfony', 'php', 'python', 'postgresql', 'redis'] });
  });

  it('leaves out a group without technology', (): void => {
    expect(keys(technologyRows([project(['angular'])]))).toEqual({ interface: ['angular'] });
    expect(technologyRows([])).toEqual([]);
  });
});

describe('leadingTechs', (): void => {
  it('takes the first of each domain before the second ones, from the interface to the mobile application', (): void => {
    expect(leadingTechs(technologyRows(PROJECTS), 6)).toEqual([
      'angular',
      'typescript',
      'nestjs',
      'symfony',
      'postgresql',
      'flutter',
    ]);
  });

  it('sorts the rows of the administration by domain again, and leaves the tools out of them', (): void => {
    const row = (id: string, techs: readonly string[]): SkillColumn => ({
      id,
      domain: id,
      techs: techs.map((key: string) => ({ key, language: null })),
      usage: '',
    });
    expect(
      leadingTechs(
        [row('back-end', ['postgresql', 'django', 'docker']), row('front-end', ['angular'])],
        6,
      ),
    ).toEqual(['angular', 'django', 'postgresql']);
  });
});

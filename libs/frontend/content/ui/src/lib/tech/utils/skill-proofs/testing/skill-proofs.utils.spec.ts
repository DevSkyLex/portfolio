import type { ProjectSummary, SkillColumn } from '@vfortin/content-web-model';
import { skillProofs } from '@internal/content-web-ui/lib/tech/utils/skill-proofs/skill-proofs.utils';

/** Builds a project that only carries technologies. */
function project(slug: string, techs: readonly string[]): ProjectSummary {
  return { slug, title: slug, summary: '', periodLabel: '', techs, featured: false, cover: null };
}

/** Builds a row that only carries technologies. */
function row(id: string, techs: readonly string[]): SkillColumn {
  return {
    id,
    domain: id,
    techs: techs.map((key: string) => ({ key, language: null })),
    usage: '',
  };
}

/** Project of each row, by slug. */
function slugs(rows: readonly SkillColumn[], projects: readonly ProjectSummary[]): string[][] {
  return [...skillProofs(rows, projects)].map(([id, proof]: [string, ProjectSummary]): string[] => [
    id,
    proof.slug,
  ]);
}

describe('skillProofs', (): void => {
  it('leads each row to the first project that uses it and that no other row took', (): void => {
    const projects: readonly ProjectSummary[] = [
      project('cadenway', ['angular', 'nestjs', 'docker']),
      project('movah', ['flutter', 'supabase']),
      project('fireguard', ['angular', 'symfony']),
      project('portfolio', ['angular', 'nestjs', 'nx']),
    ];
    expect(
      slugs(
        [
          row('interface', ['angular']),
          row('mobile', ['flutter']),
          row('services', ['nestjs', 'symfony']),
          row('tools', ['nx', 'docker']),
        ],
        projects,
      ),
    ).toEqual([
      ['interface', 'cadenway'],
      ['mobile', 'movah'],
      ['services', 'fireguard'],
      ['tools', 'portfolio'],
    ]);
  });

  it('prefers a project that carries the row to another that shares one of its technologies', (): void => {
    const projects: readonly ProjectSummary[] = [
      project('portfolio', ['nestjs', 'nx', 'zod', 'playwright']),
      project('cadenway', ['nestjs', 'docker']),
    ];
    expect(
      slugs(
        [row('services', ['nestjs']), row('tools', ['nx', 'zod', 'playwright', 'docker'])],
        projects,
      ),
    ).toEqual([
      ['services', 'portfolio'],
      ['tools', 'portfolio'],
    ]);
  });

  it('shares a project once every other one is taken, and leaves out a row without any', (): void => {
    expect(
      slugs(
        [row('interface', ['angular']), row('services', ['postgres']), row('design', ['figma'])],
        [project('atlas', ['angular', 'postgresql'])],
      ),
    ).toEqual([
      ['interface', 'atlas'],
      ['services', 'atlas'],
    ]);
  });
});

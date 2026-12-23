import type { ProjectSummary } from '@vfortin/content-web-model';
import {
  projectStack,
  projectTechs,
} from '@internal/content-web-ui/lib/tech/utils/project-techs/project-techs.utils';

/** Builds a project from its tags and the technology keys of an older snapshot. */
function project(tags: readonly string[], techs: readonly string[] = []): ProjectSummary {
  return {
    slug: 'atlas',
    title: 'Atlas',
    summary: '',
    periodLabel: '',
    techs,
    taxonomy: {
      category: { key: 'projects', label: 'Projets' },
      tags: tags.map((key: string) => ({ key, label: key })),
    },
    featured: false,
    cover: null,
  };
}

describe('projectTechs', (): void => {
  it('reads the tags then the older keys, without repeating a spelling', (): void => {
    expect(projectTechs(project(['angular', 'php'], ['Angular', 'docker']))).toEqual([
      'angular',
      'php',
      'docker',
    ]);
  });
});

describe('projectStack', (): void => {
  it('keeps the first technology of the interface, the mobile application, the API and the database', (): void => {
    expect(
      projectStack(project(['angular', 'typescript', 'symfony', 'php', 'postgresql'])),
    ).toEqual(['angular', 'symfony', 'postgresql']);
    expect(projectStack(project(['flutter', 'dart', 'supabase', 'postgresql']))).toEqual([
      'flutter',
      'supabase',
    ]);
    expect(projectStack(project([]))).toEqual([]);
  });

  it('completes a short line with the first tool that has a logo', (): void => {
    expect(
      projectStack(project(['angular', 'playwright', 'nestjs', 'nx', 'docker', 'postgresql'])),
    ).toEqual(['angular', 'nestjs', 'postgresql', 'nx']);
    // Neither a tool without logo nor a key outside the catalogue.
    expect(projectStack(project(['angular', 'playwright', 'cobol']))).toEqual(['angular']);
    expect(projectStack(project(['docker', 'angular', 'nestjs', 'postgresql', 'flutter']))).toEqual(
      ['angular', 'flutter', 'nestjs', 'postgresql'],
    );
  });
});

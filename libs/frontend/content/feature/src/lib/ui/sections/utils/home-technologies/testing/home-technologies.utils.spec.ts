import type { SiteContentService } from '@vfortin/content-web-data-access';
import {
  leadingTechnologies,
  mainTechnologies,
  padTechnologies,
} from '@internal/content-web-feature/lib/ui/sections/utils/home-technologies/home-technologies.utils';

/** Content of two domains, with the technologies that the owner chose for the first screen. */
const content = (...heroTechs: string[]): SiteContentService =>
  ({
    site: () => ({ heroTechs }),
    projects: () => [],
    skills: () =>
      [
        ['angular', 'tailwind', 'rxjs', 'ngrx'],
        ['nestjs', 'postgresql', 'docker', 'redis'],
      ].map((techs: string[], index: number): object => ({
        id: `${index}`,
        domain: '',
        usage: '',
        techs: techs.map((key: string): object => ({ key, language: null })),
      })),
  }) as unknown as SiteContentService;

describe('mainTechnologies', (): void => {
  it('takes the first ones of each domain, tools aside, while the owner chose none', (): void => {
    expect(mainTechnologies(content())).toEqual([
      'angular',
      'tailwind',
      'rxjs',
      'nestjs',
      'postgresql',
      'redis',
    ]);
  });

  it('takes the first six that the owner chose, in their order', (): void => {
    const chosen: string[] = ['figma', 'docker', 'svelte', 'git', 'react', 'vue', 'angular'];
    expect(mainTechnologies(content(...chosen))).toEqual(chosen.slice(0, 6));
    // A shorter choice is not completed: the words name what the owner wants to name.
    expect(mainTechnologies(content('figma', 'docker'))).toEqual(['figma', 'docker']);
  });

  it('names a technology once, whatever its names', (): void => {
    expect(mainTechnologies(content('postgres', 'docker', 'postgresql'))).toEqual([
      'postgresql',
      'docker',
    ]);
  });
});

describe('leadingTechnologies', (): void => {
  it('lights the main technologies, without a logo or not', (): void => {
    expect(leadingTechnologies(content())).toEqual(mainTechnologies(content()));
    expect(leadingTechnologies(content('sql', 'docker'))).toEqual(['sql', 'docker']);
  });

  it('lights the first keys of the pad when no main technology has one', (): void => {
    expect(leadingTechnologies(content('sql', 'cobol'))).toEqual([
      'angular',
      'tailwind',
      'rxjs',
      'ngrx',
      'nestjs',
      'postgresql',
    ]);
  });
});

describe('padTechnologies', (): void => {
  const home: readonly string[] = [
    'angular',
    'tailwind',
    'rxjs',
    'ngrx',
    'nestjs',
    'postgresql',
    'docker',
    'redis',
  ];

  it('gives every technology of the home page', (): void => {
    expect(padTechnologies(content())).toEqual(home);
  });

  it('puts the choice of the owner before them', (): void => {
    expect(padTechnologies(content('figma', 'docker'))).toEqual(['figma', 'docker', ...home]);
  });
});

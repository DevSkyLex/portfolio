import { LOCALE_ID } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CONTENT_SNAPSHOTS, provideContentSnapshots } from '@vfortin/content-web-data-access';
import { HeroSectionComponent } from '@internal/content-web-feature/lib/ui/sections/hero-section/hero-section.component';

/**
 * Constant snapshot
 *
 * @description
 * Minimal French content snapshot that fills what the hero reads: the profile links, a project and the
 * technologies.
 */
const snapshot = {
  locale: 'fr',
  revision: 1,
  profile: {
    heroIntro: 'Intro du hero.',
    aboutStatement: '',
    aboutLead: '',
    facts: [],
    links: [
      { kind: 'email', url: 'mailto:morgan@example.com', label: 'morgan@example.com' },
      { kind: 'github', url: 'https://github.com/example', label: 'GitHub' },
    ],
  },
  projects: [
    {
      slug: 'atlas',
      title: 'Atlas',
      summary: 'Résumé.',
      lead: 'Intro.',
      periodLabel: '2026',
      client: '',
      role: '',
      place: '',
      siteUrl: null,
      techs: [],
      featured: true,
      article: { type: 'doc', content: [{ type: 'paragraph' }] },
      cover: null,
      seo: { title: null, description: null, keywords: [] },
    },
  ],
  timeline: [],
  skills: [
    {
      id: 'interface',
      domain: 'Interface',
      techs: [{ key: 'angular', language: null }],
      usage: '',
    },
    { id: 'api', domain: 'API', techs: [{ key: 'nestjs', language: null }], usage: '' },
  ],
  legal: {
    notice: {
      updatedOn: '2026-11-02',
      document: { type: 'doc', content: [{ type: 'paragraph' }] },
    },
    privacy: {
      updatedOn: '2026-11-02',
      document: { type: 'doc', content: [{ type: 'paragraph' }] },
    },
  },
} as const;

describe('HeroSectionComponent', (): void => {
  beforeEach((): void => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'fr' },
        provideContentSnapshots({ fr: snapshot, en: { ...snapshot, locale: 'en' } }),
      ],
    });
  });

  async function render(): Promise<ComponentFixture<HeroSectionComponent>> {
    const fixture: ComponentFixture<HeroSectionComponent> =
      TestBed.createComponent(HeroSectionComponent);
    await fixture.whenStable();
    return fixture;
  }

  it('names the job and the place, then greets and lists the main technologies', async (): Promise<void> => {
    const root: HTMLElement = (await render()).nativeElement;
    expect(root.querySelector('h1')?.textContent.trim()).toBe('Développeur web fullstack à Blois.');
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(
      [...root.querySelectorAll('h1 ~ p')].map((p: Element): string => p.textContent.trim()),
    ).toEqual([
      'Hello, moi c’est Valentin.',
      'Je crée des applications web et mobiles, de l’interface jusqu’à l’API et la base de données.',
    ]);
    expect(
      [...root.querySelectorAll('content-tech-list li')].map((tech: Element): string =>
        tech.textContent.trim(),
      ),
    ).toEqual(['Angular', 'NestJS']);
  });

  it('names its technologies beside their keys', async (): Promise<void> => {
    const root: HTMLElement = (await render()).nativeElement;
    expect(root.querySelector('content-tech-stage h1')).not.toBeNull();
    expect(root.querySelector('content-tech-stage canvas')).not.toBeNull();
  });

  /** Name and address of each link. */
  function links(root: HTMLElement): (string | null)[][] {
    return [...root.querySelectorAll('a')].map((link: HTMLAnchorElement): (string | null)[] => [
      link.getAttribute('aria-label') ?? link.textContent.trim(),
      link.getAttribute('href'),
    ]);
  }

  it('links to the projects, the contact and the public profiles', async (): Promise<void> => {
    expect(links((await render()).nativeElement)).toEqual([
      ['Voir les projets', '/#projects'],
      ['Me contacter', '/#contact'],
      ['GitHub', 'https://github.com/example'],
    ]);
  });

  it('leaves out the way to the projects while none is published', async (): Promise<void> => {
    TestBed.overrideProvider(CONTENT_SNAPSHOTS, {
      useValue: { fr: { ...snapshot, projects: [] } },
    });
    expect(links((await render()).nativeElement)).toEqual([
      ['Me contacter', '/#contact'],
      ['GitHub', 'https://github.com/example'],
    ]);
  });
});

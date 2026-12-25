import { LOCALE_ID, signal, type WritableSignal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import {
  CONTENT_SNAPSHOTS,
  provideContentSnapshots,
  SiteContentService,
} from '@vfortin/content-web-data-access';
import { TechStageComponent } from '@vfortin/content-web-ui';
import { SiteTintService } from '@internal/content-web-feature/lib/services/site-tint/site-tint.service';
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

/**
 * Constant settings
 *
 * @description
 * Settings of a site whose owner changed nothing.
 */
const settings: Readonly<Record<string, unknown>> = {
  sections: ['projects', 'skills', 'about', 'journey', 'faq', 'contact'].map(
    (key: string): object => ({
      key,
      visible: true,
      title: null,
      menu: null,
      intro: null,
      link: null,
    }),
  ),
  copy: {},
  heroTechs: [],
  socialImage: null,
  cv: null,
  availability: null,
};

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

  async function render(
    contactOnPhone: boolean = false,
  ): Promise<ComponentFixture<HeroSectionComponent>> {
    const fixture: ComponentFixture<HeroSectionComponent> =
      TestBed.createComponent(HeroSectionComponent);
    fixture.componentRef.setInput('contactOnPhone', contactOnPhone);
    await fixture.whenStable();
    return fixture;
  }

  /** Gives the site the settings of the owner, before the first screen is drawn. */
  function own(site: object, fields: object = {}): void {
    const fr: object = { ...snapshot, ...fields, site: { ...settings, ...site } };
    TestBed.overrideProvider(CONTENT_SNAPSHOTS, { useValue: { fr } });
  }

  /** Names of the technologies under the text. */
  const names = (root: HTMLElement): string[] =>
    [...root.querySelectorAll('content-tech-list li')].map((tech: Element): string =>
      tech.textContent.trim(),
    );

  it('names the job and the place, then greets and lists the main technologies', async (): Promise<void> => {
    const root: HTMLElement = (await render()).nativeElement;
    expect(root.querySelector('h1')?.textContent.trim()).toBe('Développeur web fullstack à Blois.');
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(root.querySelector<HTMLElement>('h1 > span')?.style.fontSize).toBe('');
    expect(root.querySelector('h1 > span')?.className).toBe('block');
    expect(
      [...root.querySelectorAll('h1 ~ p')].map((p: Element): string => p.textContent.trim()),
    ).toEqual([
      'Hello, moi c’est Valentin.',
      'Je crée des applications web et mobiles, de l’interface jusqu’à l’API et la base de données.',
    ]);
    expect(names(root)).toEqual(['Angular', 'NestJS']);
    expect(root.querySelector('a[aria-label="GitHub"]')?.parentElement).toBe(
      root.querySelector('a[href="/#projects"]')?.parentElement,
    );
  });

  it('shows the texts of the owner, the title smaller when a line is wide', async (): Promise<void> => {
    own({
      copy: {
        'hero.titleFirst': 'Développement web mobile',
        'hero.titleSecond': 'et API : à distance',
        'hero.hello': 'Bonjour !',
        'hero.subtitle': 'Un texte d’accueil.',
        'hero.projects': 'Parcourir les projets',
        'hero.contact': 'Écrire',
      },
    });
    const root: HTMLElement = (await render()).nativeElement;
    const lines: HTMLElement[] = [...root.querySelectorAll<HTMLElement>('h1 > span')];
    expect(
      lines.map((line: HTMLElement): string[] =>
        [...line.children].map((word: Element): string => word.textContent),
      ),
    ).toEqual([
      ['Développement', 'web', 'mobile'],
      ['et', 'API\u00a0:', 'à', 'distance'],
    ]);
    // Each word arrives after the one before it, from a line to the other.
    expect(root.querySelector<HTMLElement>('h1 > span + span > span > span')?.style).toMatchObject({
      animationDelay: '150ms',
    });
    expect(lines.map(({ style }: HTMLElement): string => style.fontSize)).toEqual([
      '0.632em',
      '0.632em',
    ]);
    // The size only knows the width of the line: a word that a phone cannot hold is cut.
    expect(
      lines.every(({ classList }: HTMLElement): boolean => classList.contains('wrap-anywhere')),
    ).toBe(true);
    expect(
      [...root.querySelectorAll('h1 ~ p')].map((p: Element): string => p.textContent.trim()),
    ).toEqual(['Bonjour\u00a0!', 'Un texte d’accueil.']);
    expect(links(root).slice(0, 2)).toEqual([
      ['Parcourir les projets', '/#projects'],
      ['Écrire', '/#contact'],
    ]);
  });

  it('shows the button of the contact on a phone when the header leaves it there', async (): Promise<void> => {
    const shown = async (contactOnPhone: boolean): Promise<boolean | undefined> =>
      (await render(contactOnPhone)).nativeElement
        .querySelector('a[href="/#contact"]')
        ?.classList.contains('@max-[48rem]:inline-flex!');
    expect([await shown(false), await shown(true)]).toEqual([false, true]);
  });

  it('keeps the profiles together beside a label of the owner', async (): Promise<void> => {
    own({ copy: { 'hero.projects': 'Parcourir les projets' } });
    const root: HTMLElement = (await render()).nativeElement;
    expect(root.querySelector('a[aria-label="GitHub"]')?.parentElement?.parentElement).toBe(
      root.querySelector('a[href="/#projects"]')?.parentElement,
    );
  });

  it('says when the owner is available, under the buttons', async (): Promise<void> => {
    own({ availability: 'Disponible dès maintenant !' });
    const root: HTMLElement = (await render()).nativeElement;
    const line: Element | null | undefined =
      root.querySelector('a[href="/#contact"]')?.parentElement?.nextElementSibling;
    expect(line?.textContent?.trim()).toBe('Disponible dès maintenant\u00a0!');
    expect(line?.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
  });

  it('names the technologies that the owner chose, and prints the others around them', async (): Promise<void> => {
    own({ heroTechs: ['docker', 'cobol', 'svelte', 'git', 'react', 'vue', 'figma'] });
    const fixture: ComponentFixture<HeroSectionComponent> = await render();
    const root: HTMLElement = fixture.nativeElement;
    // One that the catalogue does not know has a name, and no key to press.
    expect(names(root)).toHaveLength(6);
    expect(root.querySelectorAll('content-tech-list button')).toHaveLength(5);
    expect(
      [...root.querySelectorAll('content-tech-stage [hidden] [data-tech]')].map(
        (logo: Element): string | null => logo.getAttribute('data-tech'),
      ),
    ).toHaveLength(8);
  });

  it('names its technologies beside their keys', async (): Promise<void> => {
    const root: HTMLElement = (await render()).nativeElement;
    expect(root.querySelector('content-tech-stage h1')).not.toBeNull();
    expect(root.querySelector('content-tech-stage canvas')).not.toBeNull();
  });

  it('opens with a key down, and gives the site the colour of the one that is pressed', async (): Promise<void> => {
    vi.spyOn(Math, 'random').mockReturnValueOnce(0);
    const tint: SiteTintService = TestBed.inject(SiteTintService);
    tint.start(TestBed.inject(SiteContentService));
    const fixture: ComponentFixture<HeroSectionComponent> = await render();
    const names: HTMLButtonElement[] = [
      ...fixture.nativeElement.querySelectorAll('content-tech-list button'),
    ];
    const pressed = (): (string | null)[] =>
      names.map((name: HTMLButtonElement): string | null => name.getAttribute('aria-pressed'));
    expect(pressed()).toEqual(['true', 'false']);
    names[1]?.click();
    await fixture.whenStable();
    expect(tint.tech()).toBe('nestjs');
    expect(pressed()).toEqual(['false', 'true']);
    names[1]?.click();
    await fixture.whenStable();
    expect(tint.tech()).toBe('nestjs');
    expect(pressed()).toEqual(['false', 'false']);
  });

  it('gives the site the colour of the keys that the pad puts down by itself, once none is kept', async (): Promise<void> => {
    const tint: SiteTintService = TestBed.inject(SiteTintService);
    const down: WritableSignal<string | null> = signal<string | null>(null);
    tint.keep('nestjs');
    const fixture: ComponentFixture<HeroSectionComponent> = await render();
    const stage: TechStageComponent = fixture.debugElement.query(
      By.directive(TechStageComponent),
    ).componentInstance;
    Object.defineProperty(stage, 'down', { value: down });
    tint.keep(null);
    await fixture.whenStable();
    // Before the pad is there, the site keeps its colour.
    expect(tint.tech()).toBe('nestjs');
    down.set('angular');
    await fixture.whenStable();
    expect(tint.tech()).toBe('angular');
    // A neutral one has no colour to give.
    down.set('symfony');
    await fixture.whenStable();
    expect(tint.tech()).toBe('angular');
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
      ['Voir la suite de la page', '/#projects'],
    ]);
  });

  it('leads to the list of the projects when the owner hides their section', async (): Promise<void> => {
    own({
      sections: [
        { key: 'skills', visible: true, title: null, menu: null, intro: null, link: null },
        { key: 'projects', visible: false, title: null, menu: null, intro: null, link: null },
        { key: 'contact', visible: true, title: null, menu: null, intro: null, link: null },
      ],
    });
    expect(links((await render()).nativeElement)).toEqual([
      ['Voir les projets', '/articles?category=projects'],
      ['Me contacter', '/#contact'],
      ['GitHub', 'https://github.com/example'],
      ['Voir la suite de la page', '/#skills'],
    ]);
  });

  it('leaves out the way to the projects while none is published', async (): Promise<void> => {
    TestBed.overrideProvider(CONTENT_SNAPSHOTS, {
      useValue: { fr: { ...snapshot, projects: [] } },
    });
    expect(links((await render()).nativeElement)).toEqual([
      ['Me contacter', '/#contact'],
      ['GitHub', 'https://github.com/example'],
      ['Voir la suite de la page', '/#skills'],
    ]);
  });
});

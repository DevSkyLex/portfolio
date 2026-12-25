import { LOCALE_ID } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideContentSnapshots } from '@vfortin/content-web-data-access';
import { ContentSectionsComponent } from '@internal/content-web-feature/lib/ui/sections/content-sections/content-sections.component';

/**
 * Constant snapshot
 *
 * @description
 * French snapshot that fills every section but the projects, with one question more than the home page shows.
 */
const snapshot: Readonly<Record<string, unknown>> = {
  locale: 'fr',
  revision: 1,
  profile: {
    heroIntro: '',
    aboutStatement: 'Phrase.',
    aboutLead: 'Texte.',
    facts: [{ label: 'Lieu', value: 'Ville-Exemple' }],
  },
  projects: [],
  timeline: [
    {
      id: 'job',
      kind: 'experience',
      title: 'Poste',
      place: 'Ville-Exemple',
      description: 'Description.',
      start: { year: 2023, month: 9 },
      end: null,
      techs: [],
    },
  ],
  skills: [
    { id: 'web', domain: 'Web', techs: [{ key: 'angular', language: null }], usage: 'Interfaces.' },
  ],
  faq: ['place', 'price', 'time', 'tools'].map((id: string): object => ({
    id,
    question: `Question ${id} ?`,
    answer: 'Réponse.',
  })),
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
};

/**
 * Constant projects
 *
 * @description
 * One project more than the home page shows.
 */
const projects: readonly object[] = ['atlas', 'borea', 'cedre', 'dune', 'estran'].map(
  (slug: string): object => ({
    slug,
    title: slug,
    summary: 'Résumé.',
    lead: 'Intro.',
    periodLabel: '2026',
    client: '',
    role: '',
    place: '',
    siteUrl: null,
    techs: ['angular'],
    featured: false,
    article: { type: 'doc', content: [{ type: 'paragraph' }] },
    cover: null,
    seo: { title: null, description: null, keywords: [] },
  }),
);

/** Texts of the owner for a section. */
type Texts = Readonly<Partial<Record<'title' | 'menu' | 'intro' | 'link', string>>>;

/**
 * Function render
 *
 * @description
 * Draws the sections for the settings of the owner.
 *
 * @param {object} fields - Fields of the snapshot to replace.
 * @param {readonly string[]} order - Sections in the order of the owner, the contact last.
 * @param {readonly string[]} hidden - Those they hide.
 * @param {Readonly<Record<string, Texts>>} texts - What they wrote.
 * @param {object} settings - Their other settings.
 *
 * @returns {Promise<Element[]>} Sections of the page.
 */
async function render(
  fields: object,
  order: readonly string[],
  hidden: readonly string[] = [],
  texts: Readonly<Record<string, Texts>> = {},
  settings: object = {},
): Promise<Element[]> {
  const site: object = {
    sections: order.map((key: string): object => ({
      key,
      visible: !hidden.includes(key),
      title: null,
      menu: null,
      intro: null,
      link: null,
      ...texts[key],
    })),
    copy: {},
    heroTechs: [],
    socialImage: null,
    cv: null,
    availability: null,
    ...settings,
  };
  const fr: object = { ...snapshot, ...fields, site };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: LOCALE_ID, useValue: 'fr' },
      provideContentSnapshots({ fr, en: { ...fr, locale: 'en' } }),
    ],
  });
  const fixture: ComponentFixture<ContentSectionsComponent> =
    TestBed.createComponent(ContentSectionsComponent);
  await fixture.whenStable();
  return [...(fixture.nativeElement as HTMLElement).querySelectorAll(':scope > * > section')];
}

/** Id, title, introduction and link beside or under them, of each section. */
const words = (sections: readonly Element[]): (string | undefined)[][] =>
  sections.map((section: Element): (string | undefined)[] => [
    section.id,
    section.querySelector('h2')?.textContent?.trim(),
    section.querySelector('h2 + p')?.textContent?.trim(),
    section
      .querySelector('a[href="/faq"], a[href="/articles?category=projects"]')
      ?.textContent?.trim(),
  ]);

const id = (section: Element): string => section.id;

describe('ContentSectionsComponent', (): void => {
  it('draws the filled sections in the order of the owner', async (): Promise<void> => {
    // The projects are empty: their place in the order does not bring them back. The contact is not its own.
    const order: readonly string[] = ['faq', 'projects', 'journey', 'about', 'skills', 'contact'];
    expect((await render({}, order)).map(id)).toEqual(['faq', 'journey', 'about', 'skills']);
  });

  it('leaves out the sections that the owner hides', async (): Promise<void> => {
    const order: readonly string[] = ['journey', 'projects', 'skills', 'faq', 'about', 'contact'];
    expect((await render({}, order, ['skills', 'faq'])).map(id)).toEqual(['journey', 'about']);
  });

  it('shows the texts of the owner under the same anchors, each mark on the line of its word', async (): Promise<void> => {
    const order: readonly string[] = ['projects', 'skills', 'about', 'journey', 'faq', 'contact'];
    expect(
      words(
        await render({ projects }, order, [], {
          projects: {
            title: 'Réalisations',
            menu: 'Nom du menu',
            intro: 'Leur contexte ; leurs choix.',
            link: 'Voir toutes les réalisations',
          },
          skills: { title: 'Mes outils' },
          about: { title: 'Qui suis-je ?', intro: 'En trois lignes.' },
          journey: { intro: 'Des ateliers, puis des projets.' },
          faq: { title: 'Vos questions', link: 'Lire toutes les réponses' },
        }),
      ),
    ).toEqual([
      [
        'projects',
        'Réalisations',
        'Leur contexte\u00a0; leurs choix.',
        'Voir toutes les réalisations',
      ],
      ['skills', 'Mes outils', undefined, undefined],
      ['about', 'Qui suis-\u2060je\u00a0?', 'En trois lignes.', undefined],
      ['journey', 'Parcours', 'Des ateliers, puis des projets.', undefined],
      ['faq', 'Vos questions', undefined, 'Lire toutes les réponses'],
    ]);
  });

  it('puts the CV beside the title of the journey, and the words of the owner on its graph', async (): Promise<void> => {
    const cv: object = { url: '/media/cv.pdf', bytes: 241_664 };
    const copy: object = { 'timeline.today': 'En ce moment' };
    const [journey]: Element[] = await render({}, ['journey', 'contact'], [], {}, { cv, copy });
    const link: HTMLAnchorElement | null | undefined = journey?.querySelector('a');
    expect(link?.parentElement?.previousElementSibling?.querySelector('h2')?.id).toBe(
      'journey-title',
    );
    expect(link?.textContent?.trim()).toBe('Voir mon CV');
    // The name starts with the visible words, and announces the file.
    expect(link?.getAttribute('aria-label')?.replace(/\s/g, ' ')).toBe('Voir mon CV (PDF, 242 ko)');
    // It opens in the same tab, in the reader of the browser.
    expect(['href', 'target', 'download'].map((name) => link?.getAttribute(name))).toEqual([
      '/media/cv.pdf',
      null,
      null,
    ]);
    expect(journey?.querySelector('content-timeline')?.firstElementChild?.textContent?.trim()).toBe(
      'En ce moment',
    );
  });

  it('keeps the texts of the site while the owner wrote none', async (): Promise<void> => {
    const order: readonly string[] = ['projects', 'skills', 'about', 'journey', 'faq', 'contact'];
    expect(words(await render({ projects }, order))).toEqual([
      ['projects', 'Projets', undefined, 'Tous les projets'],
      ['skills', 'Ce que je fais', undefined, undefined],
      ['about', 'À propos', undefined, undefined],
      ['journey', 'Parcours', undefined, undefined],
      ['faq', 'Questions fréquentes', undefined, 'Toutes les questions'],
    ]);
  });

  it('draws the journey without a CV and with today at the top while the owner set neither', async (): Promise<void> => {
    const [journey]: Element[] = await render({}, ['journey', 'contact']);
    expect(journey?.querySelector('a')).toBeNull();
    expect(journey?.querySelector('content-timeline')?.firstElementChild?.textContent?.trim()).toBe(
      'Aujourd’hui',
    );
  });
});

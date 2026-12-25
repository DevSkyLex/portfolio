import { LOCALE_ID } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideContentSnapshots, provideSiteOrigin } from '@vfortin/content-web-data-access';
import { FaqPageComponent } from '@internal/content-web-feature/lib/ui/pages/faq-page/faq-page.component';

/**
 * Constant snapshot
 *
 * @description
 * Minimal French content snapshot whose only filled collection is the FAQ.
 */
const snapshot: {
  readonly faq: { readonly id: string; readonly question: string; readonly answer: string }[];
  readonly [key: string]: unknown;
} = {
  locale: 'fr',
  revision: 1,
  profile: { heroIntro: '', aboutStatement: '', aboutLead: '', facts: [] },
  projects: [],
  timeline: [],
  skills: [],
  faq: [
    { id: 'availability', question: 'Êtes-vous disponible ?', answer: 'Oui.\nDès janvier.' },
    { id: 'remote', question: 'Travaillez-vous à distance ?', answer: 'Oui.' },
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
};

/**
 * Function siteWith
 *
 * @description
 * Settings of a site whose owner wrote only the given title of the section and texts.
 *
 * @param {string | null} title - Title of the section of the questions.
 * @param {Readonly<Record<string, string>>} copy - Texts by key.
 */
const siteWith = (
  title: string | null,
  copy: Readonly<Record<string, string>>,
): Readonly<Record<string, unknown>> => ({
  sections: [{ key: 'faq', visible: true, title, menu: 'Aide', intro: null, link: null }],
  copy,
  heroTechs: [],
  socialImage: null,
  cv: null,
  availability: null,
});

/**
 * Function description
 *
 * @description
 * Reads the description that the page gives to the search engines.
 */
const description = (): string | null =>
  document.head.querySelector('meta[name="description"]')?.getAttribute('content') ?? null;

/**
 * Function render
 *
 * @description
 * Renders the page over a French snapshot holding two questions.
 *
 * @param {Readonly<Record<string, unknown>>} [site] - Settings of the owner; none leaves the site as it is.
 *
 * @returns {Promise<ComponentFixture<FaqPageComponent>>} Stable fixture.
 */
async function render(
  site?: Readonly<Record<string, unknown>>,
): Promise<ComponentFixture<FaqPageComponent>> {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideSiteOrigin(),
      { provide: LOCALE_ID, useValue: 'fr' },
      provideContentSnapshots({ fr: { ...snapshot, site }, en: { ...snapshot, locale: 'en' } }),
    ],
  });
  const fixture: ComponentFixture<FaqPageComponent> = TestBed.createComponent(FaqPageComponent);
  await fixture.whenStable();
  return fixture;
}

describe('FaqPageComponent', (): void => {
  it('titles the page and lists every question under it, in editorial order', async (): Promise<void> => {
    const root: HTMLElement = (await render()).nativeElement;
    expect(root.querySelector('h1')?.textContent.trim()).toBe('Questions fréquentes');
    expect(document.title).toBe('Questions fréquentes — Valentin Fortin');
    expect(description()).toBe(
      'Réponses de Valentin Fortin, développeur web fullstack, aux questions les plus fréquentes sur son travail.',
    );
    expect(
      [
        ...root.querySelectorAll<HTMLButtonElement>('h2 > button[data-slot="accordion-trigger"]'),
      ].map((trigger: HTMLButtonElement): string => trigger.textContent.trim()),
    ).toEqual([
      // Bound to their word, so that no line starts with the pronoun or the question mark.
      'Êtes-\u2060vous disponible\u00a0?',
      'Travaillez-\u2060vous à distance\u00a0?',
    ]);
  });

  it('takes the title that the owner gave to the section, and only its heading', async (): Promise<void> => {
    const root: HTMLElement = (await render(siteWith('Vos questions', {}))).nativeElement;
    expect(root.querySelector('h1')?.textContent.trim()).toBe('Vos questions');
    expect(document.title).toBe('Questions fréquentes — Valentin Fortin');
  });

  it('writes the title and the description of the owner for the search engines', async (): Promise<void> => {
    const root: HTMLElement = (
      await render(
        siteWith(null, {
          'seo.faq.title': 'Vos questions, mes réponses',
          'seo.faq.description': 'Tout ce que l’on me demande.',
        }),
      )
    ).nativeElement;
    expect(document.title).toBe('Vos questions, mes réponses');
    expect(description()).toBe('Tout ce que l’on me demande.');
    expect(document.head.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe(
      'Vos questions, mes réponses',
    );
    expect(root.querySelector('h1')?.textContent.trim()).toBe('Questions fréquentes');
  });
});

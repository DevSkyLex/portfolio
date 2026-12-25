import { LOCALE_ID } from '@angular/core';
import {
  type ComponentFixture,
  type DeferBlockFixture,
  DeferBlockState,
  TestBed,
} from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideContentSnapshots } from '@vfortin/content-web-data-access';
import { AboutSectionComponent } from '@internal/content-web-feature/lib/ui/sections/about-section/about-section.component';

/**
 * Constant snapshot
 *
 * @description
 * Minimal French content snapshot whose profile is complete.
 */
const snapshot: Readonly<Record<string, unknown>> = {
  locale: 'fr',
  revision: 1,
  profile: {
    heroIntro: '',
    aboutStatement: 'Je crée des outils fictifs. Ils servent aux exemples.',
    aboutLead: 'Premier paragraphe : court.\nSecond paragraphe.',
    facts: [
      { label: 'Lieu', value: 'Ville-Exemple' },
      { label: 'Plateformes', value: 'Web' },
    ],
  },
  projects: [],
  timeline: [],
  skills: [],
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
 * Constant SKILLS
 *
 * @description
 * Skills that give a technology to each layer of the drawing.
 */
const SKILLS: readonly unknown[] = [
  {
    id: 'web',
    domain: 'Web',
    techs: ['angular', 'nestjs', 'postgresql'].map((key: string): unknown => ({
      key,
      language: null,
    })),
    usage: '',
  },
];

/**
 * Function render
 *
 * @description
 * Renders the section over the snapshot, with these skills and these fields of the profile, its drawing loaded.
 */
async function render(
  skills: readonly unknown[] = [],
  profile: Readonly<Record<string, unknown>> = {},
): Promise<HTMLElement> {
  const content: Readonly<Record<string, unknown>> = {
    ...snapshot,
    skills,
    profile: { ...(snapshot['profile'] as object), ...profile },
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: LOCALE_ID, useValue: 'fr' },
      provideContentSnapshots({ fr: content, en: { ...content, locale: 'en' } }),
    ],
  });
  const fixture: ComponentFixture<AboutSectionComponent> =
    TestBed.createComponent(AboutSectionComponent);
  await fixture.whenStable();
  const blocks: DeferBlockFixture[] = await fixture.getDeferBlocks();
  for (const block of blocks) await block.render(DeferBlockState.Complete);
  return fixture.nativeElement;
}

describe('AboutSectionComponent', (): void => {
  it('shows the statement, the text and the facts of the profile', async (): Promise<void> => {
    const root: HTMLElement = await render();
    const section: HTMLElement | null = root.querySelector('section#about');
    expect(section?.getAttribute('aria-labelledby')).toBe('about-title');
    expect(root.querySelector('h2#about-title')?.textContent.trim()).toBe('À propos');

    const [statement, text]: HTMLParagraphElement[] = [...root.querySelectorAll('p')];
    expect(statement?.textContent.replace(/\s+/g, ' ').trim()).toBe(
      'Je crée des outils fictifs. Ils servent aux exemples.',
    );
    expect(statement?.querySelector('.text-fg-muted')?.textContent).toBe(
      'Ils servent aux exemples.',
    );
    expect(text?.textContent).toBe('Premier paragraphe\u00a0: court.\nSecond paragraphe.');
    expect(
      [...(root.querySelector('dl')?.children ?? [])].map(
        (fact: Element): (string | undefined)[] => [
          fact.querySelector('dt')?.textContent.trim(),
          fact.querySelector('dd')?.textContent.trim(),
        ],
      ),
    ).toEqual([
      ['Lieu', 'Ville-Exemple'],
      ['Plateformes', 'Web'],
    ]);
  });

  it('sets a statement of one sentence in the full ink', async (): Promise<void> => {
    const root: HTMLElement = await render([], { aboutStatement: 'Je crée des outils fictifs.' });
    const statement: HTMLParagraphElement | null = root.querySelector('p');
    expect(statement?.textContent.trim()).toBe('Je crée des outils fictifs.');
    expect(statement?.querySelector('span')).toBeNull();
  });

  it('keeps every word in one column, beside the drawing', async (): Promise<void> => {
    const root: HTMLElement = await render(SKILLS);
    const drawing: Element | null = root.querySelector('content-stack-layers');
    expect(drawing?.textContent.trim()).toBe('');
    const place: Element | null | undefined =
      drawing?.closest('content-about-drawing')?.parentElement;
    const text: Element | null | undefined = place?.previousElementSibling;
    for (const selector of ['h2', 'p', 'dl']) expect(text?.querySelector(selector)).not.toBeNull();
    expect(place?.nextElementSibling).toBeNull();
    expect(root.querySelectorAll('dl')).toHaveLength(1);
  });

  it('gives the place of the drawing to the facts when a layer has no technology', async (): Promise<void> => {
    const root: HTMLElement = await render([]);
    expect(root.querySelector('content-stack-layers')).toBeNull();
    expect(root.querySelectorAll('dl')).toHaveLength(1);
    expect(root.querySelector('h2')?.closest('div')?.nextElementSibling?.tagName).toBe(
      'CONTENT-ABOUT-FACTS',
    );
  });
});

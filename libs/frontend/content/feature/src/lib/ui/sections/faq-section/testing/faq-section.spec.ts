import { LOCALE_ID } from '@angular/core';
import {
  DeferBlockBehavior,
  DeferBlockState,
  TestBed,
  type ComponentFixture,
  type DeferBlockFixture,
} from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CONTENT_SNAPSHOTS, provideContentSnapshots } from '@vfortin/content-web-data-access';
import { FaqSectionComponent } from '@internal/content-web-feature/lib/ui/sections/faq-section/faq-section.component';

/**
 * Constant snapshot
 *
 * @description
 * Minimal French content snapshot whose only filled collection is the FAQ, longer than the section.
 */
const snapshot: Readonly<Record<string, unknown>> = {
  locale: 'fr',
  revision: 1,
  profile: { heroIntro: '', aboutStatement: '', aboutLead: '', facts: [] },
  projects: [],
  timeline: [],
  skills: [],
  faq: ['un', 'deux', 'trois', 'quatre'].map((id: string): object => ({
    id,
    question: `Question ${id} ?`,
    answer: `Réponse ${id}.`,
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
 * Function render
 *
 * @description
 * Renders the section over four published questions, its deferred list still a placeholder.
 *
 * @returns {Promise<ComponentFixture<FaqSectionComponent>>} Stable fixture.
 */
async function render(): Promise<ComponentFixture<FaqSectionComponent>> {
  TestBed.configureTestingModule({
    deferBlockBehavior: DeferBlockBehavior.Manual,
    providers: [
      provideRouter([]),
      { provide: LOCALE_ID, useValue: 'fr' },
      provideContentSnapshots({ fr: snapshot, en: { ...snapshot, locale: 'en' } }),
    ],
  });
  const fixture: ComponentFixture<FaqSectionComponent> =
    TestBed.createComponent(FaqSectionComponent);
  await fixture.whenStable();
  return fixture;
}

describe('FaqSectionComponent', (): void => {
  it('titles its anchor, reads its questions and leads to all of them before its list is loaded', async (): Promise<void> => {
    const root: HTMLElement = (await render()).nativeElement;
    const section: HTMLElement | null = root.querySelector('section#faq');
    expect(section?.getAttribute('aria-labelledby')).toBe('faq-title');
    expect(section?.querySelector('h2#faq-title')?.textContent.trim()).toBe('Questions fréquentes');
    const link: HTMLAnchorElement | null = root.querySelector('a');
    expect(link?.textContent.trim()).toBe('Toutes les questions');
    expect(link?.getAttribute('href')).toBe('/faq');
    expect(root.querySelector('content-faq-list')).toBeNull();
    // The questions hold the place of the list, whatever the number of lines they take.
    expect(
      [...root.querySelectorAll('p')].map((question: Element): string =>
        question.textContent.trim(),
      ),
    ).toEqual(['Question un\u00a0?', 'Question deux\u00a0?', 'Question trois\u00a0?']);
    // The tile stands outside the deferred list, so that it does not change with it.
    expect(root.querySelector('p')?.closest('[data-slot="tile"]')).not.toBeNull();
    // Replaced under a reader brought to the contact: a scroll anchor in it would be lost with it.
    expect(root.querySelector('p')?.parentElement?.className).toContain('[overflow-anchor:none]');
  });

  it('leads to the page only when it holds more questions than the section', async (): Promise<void> => {
    TestBed.overrideProvider(CONTENT_SNAPSHOTS, {
      useValue: { fr: { ...snapshot, faq: (snapshot['faq'] as object[]).slice(0, 3) } },
    });
    const root: HTMLElement = (await render()).nativeElement;
    expect(root.querySelectorAll('p')).toHaveLength(3);
    expect(root.querySelector('a')).toBeNull();
  });

  it('shows the first three questions under the title of the section', async (): Promise<void> => {
    const fixture: ComponentFixture<FaqSectionComponent> = await render();
    const [list]: DeferBlockFixture[] = await fixture.getDeferBlocks();
    await list?.render(DeferBlockState.Complete);
    const root: HTMLElement = fixture.nativeElement;
    expect(
      [...root.querySelectorAll('h3 > button')].map((trigger: Element): string =>
        trigger.textContent.trim(),
      ),
    ).toEqual(['Question un\u00a0?', 'Question deux\u00a0?', 'Question trois\u00a0?']);
    expect(root.querySelector('[data-slot="tile"] content-faq-list')).not.toBeNull();
    expect(root.textContent).toContain('Réponse trois.');
    // Kept as a scroll anchor once loaded: an answer opens under its question, which stays in place.
    expect(root.innerHTML).not.toContain('overflow-anchor');
  });
});

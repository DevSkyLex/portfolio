import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { PartialMatchRouteSnapshot } from '@angular/router';
import { provideContentSnapshots } from '@vfortin/content-web-data-access';
import { faqMatchGuard } from '@internal/content-web-feature/lib/http/guards/faq-match/faq-match.guard';

/**
 * Function matches
 *
 * @description
 * Runs the guard over a French snapshot holding the supplied questions.
 */
async function matches(faq: readonly object[]): Promise<unknown> {
  const snapshot: object = {
    locale: 'fr',
    revision: 1,
    profile: { heroIntro: '', aboutStatement: '', aboutLead: '', facts: [] },
    projects: [],
    timeline: [],
    skills: [],
    faq,
    legal: {
      notice: { updatedOn: '2026-11-02', document: { type: 'doc', content: [] } },
      privacy: { updatedOn: '2026-11-02', document: { type: 'doc', content: [] } },
    },
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: LOCALE_ID, useValue: 'fr' },
      provideContentSnapshots({ fr: snapshot, en: snapshot }),
    ],
  });
  return TestBed.runInInjectionContext((): ReturnType<typeof faqMatchGuard> =>
    faqMatchGuard({ path: 'faq' }, [], {} as PartialMatchRouteSnapshot),
  );
}

describe('faqMatchGuard', (): void => {
  it('opens the page once a question is published', async (): Promise<void> => {
    await expect(
      matches([{ id: 'remote', question: 'À distance ?', answer: 'Oui.' }]),
    ).resolves.toBe(true);
  });

  it('falls through to the not-found page without a question', async (): Promise<void> => {
    await expect(matches([])).resolves.toBe(false);
  });
});

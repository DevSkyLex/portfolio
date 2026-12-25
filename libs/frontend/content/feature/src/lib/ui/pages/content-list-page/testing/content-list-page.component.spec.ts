import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideContentSnapshots, provideSiteOrigin } from '@vfortin/content-web-data-access';
import { ContentListPageComponent } from '@internal/content-web-feature/lib/ui/pages/content-list-page/content-list-page.component';

/**
 * Constant snapshot
 *
 * @description
 * Minimal French content snapshot without an article.
 */
const snapshot: Readonly<Record<string, unknown>> = {
  locale: 'fr',
  revision: 1,
  profile: { heroIntro: '', aboutStatement: '', aboutLead: '', facts: [] },
  projects: [],
  timeline: [],
  skills: [],
  faq: [],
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
 * Function open
 *
 * @description
 * Opens an address of the articles page on a site whose owner wrote only the given texts.
 *
 * @param {string} url - Address, with its filters.
 * @param {Readonly<Record<string, string>>} copy - Texts by key.
 *
 * @returns {Promise<string | undefined>} Title of the page, as it is read.
 */
async function open(
  url: string,
  copy: Readonly<Record<string, string>>,
): Promise<string | undefined> {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: 'articles', component: ContentListPageComponent }]),
      provideSiteOrigin(),
      { provide: LOCALE_ID, useValue: 'fr' },
      provideContentSnapshots({
        fr: {
          ...snapshot,
          site: {
            sections: [],
            copy,
            heroTechs: [],
            socialImage: null,
            cv: null,
            availability: null,
          },
        },
        en: { ...snapshot, locale: 'en' },
      }),
    ],
  });
  const harness: RouterTestingHarness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url, ContentListPageComponent);
  return harness.routeNativeElement?.querySelector('h1')?.textContent.trim();
}

/**
 * Function description
 *
 * @description
 * Reads the description that the page gives to the search engines.
 */
const description = (): string | null =>
  document.head.querySelector('meta[name="description"]')?.getAttribute('content') ?? null;

describe('ContentListPageComponent', (): void => {
  it.each<string>(['/articles', '/articles?q=angular&category=engineering'])(
    'keeps the texts of the site at %s while the owner wrote none',
    async (url: string): Promise<void> => {
      await expect(open(url, {})).resolves.toBe('Articles');
      expect(document.title).toBe('Articles — Valentin Fortin');
      expect(description()).toBe(
        'Études de cas et articles de Valentin Fortin, à filtrer par catégorie ou par technologie.',
      );
    },
  );

  it('takes the title of the owner for its heading only', async (): Promise<void> => {
    await expect(open('/articles', { 'articles.title': 'Tout lire' })).resolves.toBe('Tout lire');
    expect(document.title).toBe('Articles — Valentin Fortin');
  });

  it('writes the title and the description of the owner for the search engines, filtered or not', async (): Promise<void> => {
    await expect(
      open('/articles?q=angular', {
        'seo.articles.title': 'Articles et études de cas',
        'seo.articles.description': 'Ce que j’ai construit, et comment.',
      }),
    ).resolves.toBe('Articles');
    expect(document.title).toBe('Articles et études de cas');
    expect(description()).toBe('Ce que j’ai construit, et comment.');
  });
});

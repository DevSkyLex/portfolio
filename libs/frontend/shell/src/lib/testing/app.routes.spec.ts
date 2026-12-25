import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import localeFr from '@angular/common/locales/fr';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { type Route, type Routes, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideContentSnapshots } from '@vfortin/content-web-data-access';
import { APP_ROUTES } from '@internal/web-shell/lib/app.routes';

// The legal pages spell their date in French.
registerLocaleData(localeFr);

/**
 * Function visit
 *
 * @description
 * Opens public pages one after the other in the browser, on a site whose owner wrote only the given texts.
 *
 * @param {Readonly<Record<string, string>>} copy - Texts by key.
 * @param {readonly string[]} urls - Addresses in the order of the visit.
 *
 * @returns {Promise<string[]>} Title of the document at each address.
 */
async function visit(
  copy: Readonly<Record<string, string>>,
  urls: readonly string[],
): Promise<string[]> {
  const legal: Readonly<Record<string, unknown>> = {
    updatedOn: '2026-11-02',
    document: { type: 'doc', content: [{ type: 'paragraph' }] },
  };
  const snapshot: Readonly<Record<string, unknown>> = {
    locale: 'fr',
    revision: 1,
    profile: { heroIntro: '', aboutStatement: '', aboutLead: '', facts: [] },
    projects: [],
    timeline: [],
    skills: [],
    faq: [{ id: 'remote', question: 'À distance ?', answer: 'Oui.' }],
    legal: { notice: legal, privacy: legal },
    site: {
      sections: [],
      copy,
      heroTechs: [],
      socialImage: null,
      cv: null,
      availability: null,
    },
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter(APP_ROUTES, withComponentInputBinding()),
      provideHttpClient(),
      { provide: LOCALE_ID, useValue: 'fr' },
      provideContentSnapshots({ fr: snapshot, en: { ...snapshot, locale: 'en' } }),
    ],
  });
  const harness: RouterTestingHarness = await RouterTestingHarness.create();
  const titles: string[] = [];
  for (const url of urls) {
    await harness.navigateByUrl(url);
    titles.push(document.title);
  }
  return titles;
}

describe('APP_ROUTES', (): void => {
  it('gives no title to a public route, which the router would write over the one of the page', (): void => {
    const titled = (routes: Routes): string[] =>
      routes.flatMap((route: Route): string[] => [
        ...(route.title === undefined ? [] : [route.path ?? '']),
        ...titled(route.children ?? []),
      ]);
    expect(titled(APP_ROUTES.filter((route: Route): boolean => route.path !== 'admin'))).toEqual(
      [],
    );
  });

  it('lets each page write the title of the site', async (): Promise<void> => {
    await expect(
      visit({}, [
        '/articles',
        '/faq',
        '/legal-notice',
        '/privacy',
        '/articles?q=angular',
        '/nothing-here',
        '/',
      ]),
    ).resolves.toEqual([
      'Articles — Valentin Fortin',
      'Questions fréquentes — Valentin Fortin',
      'Mentions légales — Valentin Fortin',
      'Politique de confidentialité — Valentin Fortin',
      'Articles — Valentin Fortin',
      'Page introuvable — Valentin Fortin',
      'Valentin Fortin — Développeur web fullstack',
    ]);
  });

  it('keeps the title of the owner on a page that the router just activated', async (): Promise<void> => {
    await expect(
      visit(
        {
          'seo.articles.title': 'Articles choisis',
          'seo.faq.title': 'Questions choisies',
          'seo.notice.title': 'Mentions choisies',
          'seo.privacy.title': 'Vie privée choisie',
          'notFound.title': 'Perdu',
        },
        ['/articles', '/faq', '/legal-notice', '/privacy', '/articles?q=angular', '/nothing-here'],
      ),
    ).resolves.toEqual([
      'Articles choisis',
      'Questions choisies',
      'Mentions choisies',
      'Vie privée choisie',
      'Articles choisis',
      'Perdu — Valentin Fortin',
    ]);
  });
});

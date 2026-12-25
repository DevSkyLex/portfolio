import { LOCALE_ID } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideContentSnapshots } from '@vfortin/content-web-data-access';
import { MaintenancePageComponent } from '@internal/web-shell/lib/pages/maintenance-page/maintenance-page.component';

/**
 * Function render
 *
 * @description
 * Renders the screen over a snapshot in maintenance, whose owner wrote only the given texts.
 *
 * @param {Readonly<Record<string, string>>} copy - Texts by key.
 *
 * @returns {Promise<HTMLElement>} Element of the screen.
 */
async function render(copy: Readonly<Record<string, string>>): Promise<HTMLElement> {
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
    legal: { notice: legal, privacy: legal },
    maintenance: { enabled: true, message: 'Retour à 14 h : à bientôt !' },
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
      provideRouter([]),
      { provide: LOCALE_ID, useValue: 'fr' },
      provideContentSnapshots({ fr: snapshot, en: { ...snapshot, locale: 'en' } }),
    ],
  });
  const fixture: ComponentFixture<MaintenancePageComponent> =
    TestBed.createComponent(MaintenancePageComponent);
  await fixture.whenStable();
  return fixture.nativeElement;
}

describe('MaintenancePageComponent', (): void => {
  it('keeps the title of the site while the owner wrote none', async (): Promise<void> => {
    const title: HTMLElement | null = (await render({})).querySelector('h1');
    // One space at both ends, as the translated message it replaces: the page is the same to the byte.
    expect(title?.textContent).toBe(' Site en maintenance ');
    expect(title?.classList.contains('wrap-break-word')).toBe(false);
    expect(document.title).toBe('Site en maintenance — Valentin Fortin');
  });

  it('shows the title of the owner, in the page and in the tab, with its message', async (): Promise<void> => {
    const root: HTMLElement = await render({ 'maintenance.title': 'En travaux !' });
    const title: HTMLElement | null = root.querySelector('h1');
    const message: HTMLElement | null = root.querySelector('main p');
    // The marks are bound to their word in the page, and stay as they are typed in the tab.
    expect(title?.textContent.trim()).toBe('En travaux\u00a0!');
    expect(title?.classList.contains('wrap-break-word')).toBe(true);
    expect(document.title).toBe('En travaux ! — Valentin Fortin');
    expect(message?.textContent.trim()).toBe('Retour à 14 h\u00a0: à bientôt\u00a0!');
    expect(message?.classList.contains('wrap-anywhere')).toBe(true);
  });
});

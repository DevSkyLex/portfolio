import { provideHttpClient } from '@angular/common/http';
import { Component, LOCALE_ID } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SiteCopyService, SiteSectionsService } from '@vfortin/content-web-data-access';
import type { Mock, MockInstance } from 'vitest';
import { SITE_DESCRIPTION } from '@internal/web-shell/lib/layout/site-layout/constants/site-description.constants';
import { SiteLayoutComponent } from '@internal/web-shell/lib/layout/site-layout/site-layout.component';

/** Settings of the owner, as the content library publishes them. */
type Settings = ReturnType<SiteCopyService['settings']>;

/** Page that the router shows. */
@Component({ template: '' })
class PageComponent {}

describe('SiteLayoutComponent (settings of the owner)', (): void => {
  let fixture: ComponentFixture<SiteLayoutComponent>;
  let root: HTMLElement;

  beforeEach(async (): Promise<void> => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '', component: PageComponent }]),
        provideHttpClient(),
        { provide: LOCALE_ID, useValue: 'fr' },
      ],
    });
    fixture = TestBed.createComponent(SiteLayoutComponent);
    await fixture.whenStable();
    root = fixture.nativeElement as HTMLElement;
  });

  afterEach((): void => {
    vi.restoreAllMocks();
    document.querySelectorAll('[data-testid="section"]').forEach((section: Element): void => {
      section.remove();
    });
  });

  /** Publishes the names that the owner gave to the sections, and their other texts. */
  async function publish(
    menus: Readonly<Partial<Record<Settings['sections'][number]['key'], string>>>,
    copy: Settings['copy'] = {},
  ): Promise<void> {
    const service: SiteCopyService = TestBed.inject(SiteCopyService);
    const settings: Settings = service.settings();
    service.publish({
      ...settings,
      copy,
      sections: settings.sections.map(
        (section: Settings['sections'][number]): Settings['sections'][number] => ({
          ...section,
          menu: menus[section.key] ?? null,
        }),
      ),
    });
    await fixture.whenStable();
  }

  /** Name and address of the links under a selector. */
  const links = (selector: string): (string | undefined)[][] =>
    [...root.querySelectorAll<HTMLAnchorElement>(selector)].map(
      (link: HTMLAnchorElement): (string | undefined)[] => [
        link.textContent?.trim(),
        link.getAttribute('href') ?? undefined,
      ],
    );

  /** Scrolls, and waits for the frame that reads the page. */
  const scroll = async (): Promise<void> => {
    window.dispatchEvent(new Event('scroll'));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await fixture.whenStable();
  };

  /** Sections of the page with their place in the window. */
  const place = (places: Readonly<Record<string, readonly [number, number]>>): void => {
    vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(5000);
    for (const [id, [top, bottom]] of Object.entries(places)) {
      const section: HTMLElement =
        document.getElementById(id) ?? document.body.appendChild(document.createElement('section'));
      section.id = id;
      section.dataset['testid'] = 'section';
      vi.spyOn(section, 'getBoundingClientRect').mockReturnValue({ top, bottom } as DOMRect);
    }
  };

  /** Address of the entries marked in the header. */
  const current = (): (string | null)[] =>
    [...root.querySelectorAll('header a[aria-current="true"]')].map(
      (link: Element): string | null => link.getAttribute('href'),
    );

  it('lists the sections in the order of the home page, under the names of the owner', async (): Promise<void> => {
    TestBed.inject(SiteSectionsService).publish(['journey', 'faq', 'projects'], true);
    await publish(
      { journey: 'Expérience', faq: 'Vos questions', contact: 'Écrire' },
      { 'hero.contact': 'Prendre contact' },
    );
    expect(links('header nav a')).toEqual([
      ['Expérience', '/#journey'],
      ['Projets', '/#projects'],
      ['Articles', '/articles'],
    ]);
    expect(links('header a[href="/#contact"]')).toEqual([['Prendre contact', '/#contact']]);
    expect(links('#site-menu nav a')).toEqual([
      ['Expérience', '/#journey'],
      ['Projets', '/#projects'],
      ['Articles', '/articles'],
      ['Écrire', '/#contact'],
    ]);
    expect(links('footer a[href="/faq"]')).toEqual([['Vos questions', '/faq']]);
  });

  /** Classes of the four parts of the header that fold together, and of its action. */
  const folds = (): Record<string, string | undefined> => ({
    navigation: root.querySelector('header app-site-nav')?.className,
    button: root.querySelector('header button[aria-controls="site-menu"]')?.className,
    menu: root.querySelector('#site-menu')?.className,
    action: root.querySelector('header a[href="/#contact"]')?.className,
  });

  it('folds the header on a wider page under long names, and leaves a long action to the hero of a phone', async (): Promise<void> => {
    TestBed.inject(SiteSectionsService).publish(['projects', 'skills', 'about', 'journey'], false);
    await publish({ projects: 'Réalisations' }, { 'hero.contact': 'Écrire' });
    expect(folds()).toEqual({
      navigation: expect.stringContaining('@max-[64rem]:hidden'),
      button: expect.stringContaining('@min-[64rem]:hidden'),
      menu: expect.stringContaining('@min-[64rem]:open:hidden'),
      action: expect.stringContaining('@max-[23.4375rem]:hidden'),
    });
    expect(Object.values(folds()).join(' ')).not.toMatch(/\[78rem\]|@max-\[48rem\]/);
    const long: string = 'Applications web pro';
    await publish(
      { projects: long, skills: long, about: long, journey: long },
      { 'hero.contact': 'Discutons de votre idée !' },
    );
    expect(folds()).toEqual({
      navigation: expect.stringContaining('@max-[78rem]:hidden'),
      button: expect.stringContaining('@min-[64rem]:inline-flex! @min-[78rem]:hidden!'),
      menu: expect.stringContaining('@min-[64rem]:open:flex! @min-[78rem]:open:hidden!'),
      action: expect.stringContaining('@max-[48rem]:hidden'),
    });
  });

  it('cuts a long name of the owner in the menu of a phone and in the footer, never one of the site', async (): Promise<void> => {
    const cut = (): (boolean | undefined)[] =>
      ['dialog nav', 'footer li:has(a[href="/faq"])'].map((selector: string) =>
        root.querySelector(selector)?.classList.contains('wrap-anywhere'),
      );
    TestBed.inject(SiteSectionsService).publish(['projects', 'faq'], true);
    await publish({});
    expect(cut()).toEqual([false, false]);
    await publish({ projects: 'Réalisations' });
    expect(cut()).toEqual([true, false]);
    await publish({ faq: 'Questionnements' });
    expect(cut()).toEqual([true, true]);
  });

  it('keeps the menu open up to the width that shows the entries', async (): Promise<void> => {
    const dialog: HTMLDialogElement | null = root.querySelector('#site-menu');
    // jsdom has no modal dialogs.
    const close: Mock<() => void> = vi.fn<() => void>();
    Object.assign(dialog ?? {}, { showModal: vi.fn<() => void>(), close });
    TestBed.inject(SiteSectionsService).publish(['projects', 'skills', 'about', 'journey'], false);
    const long: string = 'Applications web pro';
    await publish({ projects: long, skills: long, about: long, journey: long });
    root.querySelector<HTMLButtonElement>('button[aria-controls="site-menu"]')?.click();
    const width: MockInstance<() => number> = vi
      .spyOn(document.documentElement, 'clientWidth', 'get')
      .mockReturnValue(1100);
    await scroll();
    expect(close).not.toHaveBeenCalled();
    width.mockReturnValue(1248);
    await scroll();
    expect(close).toHaveBeenCalledOnce();
  });

  it('keeps the link to the questions that the home page does not show', async (): Promise<void> => {
    TestBed.inject(SiteSectionsService).publish(['projects'], true);
    await fixture.whenStable();
    expect(links('footer a[href="/faq"]')).toEqual([['FAQ', '/faq']]);
    TestBed.inject(SiteSectionsService).publish(['projects'], false);
    await fixture.whenStable();
    expect(links('footer a[href="/faq"]')).toEqual([]);
  });

  it('describes the pages without a description of their own with the one of the owner', async (): Promise<void> => {
    const description = (): string | null | undefined =>
      document.head.querySelector('meta[name="description"]')?.getAttribute('content');
    expect(description()).toBe(SITE_DESCRIPTION);
    await publish({}, { 'seo.home.description': 'Description de l’exemple.' });
    expect(description()).toBe('Description de l’exemple.');
  });

  it('follows the sections in the order of the owner', async (): Promise<void> => {
    TestBed.inject(SiteSectionsService).publish(['journey', 'projects'], false);
    await fixture.whenStable();
    // Band at 40-45 % of the 768px jsdom viewport: 307px to 346px. Both are in it: the first of the page is marked.
    place({ journey: [-900, 320], projects: [320, 1200], contact: [1200, 1900] });
    await scroll();
    expect(current()).toEqual(['/#journey']);
    place({ journey: [-1500, -200], projects: [-200, 700], contact: [700, 1400] });
    await scroll();
    expect(current()).toEqual(['/#projects']);
    place({ journey: [500, 1700], projects: [1700, 2600], contact: [2600, 3300] });
    await scroll();
    expect(current()).toEqual([]);
  });

  it('knows the first screen when the questions open the page, and marks nothing over them', async (): Promise<void> => {
    TestBed.inject(SiteSectionsService).publish(['faq', 'projects'], true);
    await fixture.whenStable();
    place({ faq: [-900, 320], projects: [320, 1200], contact: [1200, 1900] });
    await scroll();
    // The questions have no entry: the section that has one is marked, even after them.
    expect(current()).toEqual(['/#projects']);
    place({ faq: [500, 1700], projects: [1700, 2600], contact: [2600, 3300] });
    await scroll();
    expect(current()).toEqual([]);
    place({ faq: [-200, 700], projects: [700, 1600], contact: [1600, 2300] });
    await scroll();
    expect(current()).toEqual([]);
  });
});

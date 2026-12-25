import { provideHttpClient } from '@angular/common/http';
import { LOCALE_ID } from '@angular/core';
import {
  DeferBlockBehavior,
  DeferBlockState,
  TestBed,
  type ComponentFixture,
  type DeferBlockFixture,
} from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { ContactSectionComponent } from '@vfortin/contact-web-feature';
import { provideContentSnapshots } from '@vfortin/content-web-data-access';
import { HeroSectionComponent } from '@vfortin/content-web-feature';
import { HomePageComponent } from '@internal/web-shell/lib/pages/home-page/home-page.component';

/**
 * Constant snapshot
 *
 * @description
 * French snapshot without any collection: the page holds its hero and its contact.
 */
const snapshot: Record<string, unknown> = {
  locale: 'fr',
  revision: 1,
  profile: { heroIntro: '', aboutStatement: '', aboutLead: '', facts: [] },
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
 * Constant site
 *
 * @description
 * Settings of an owner who changed what the page writes itself or hands over to the contact.
 */
const site: Record<string, unknown> = {
  sections: [
    {
      key: 'contact',
      visible: true,
      title: 'Écrivez-moi',
      menu: 'Écrire',
      intro: 'Une question ?',
      link: null,
    },
  ],
  copy: {
    'contact.send': 'Envoyer !',
    'contact.sentTitle': 'C’est parti',
    'contact.subjectOther': 'Une autre raison',
    'seo.home.title': 'Accueil de l’exemple',
    'seo.home.description': 'Description de l’exemple.',
  },
  heroTechs: [],
  socialImage: null,
  cv: { url: '/media/cv.pdf', bytes: 241_664 },
  availability: 'Disponible dès maintenant',
};

describe('HomePageComponent', (): void => {
  afterEach((): void => {
    vi.restoreAllMocks();
  });

  /** Creates the page with a snapshot. */
  async function render(fr: object): Promise<ComponentFixture<HomePageComponent>> {
    TestBed.configureTestingModule({
      deferBlockBehavior: DeferBlockBehavior.Manual,
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: LOCALE_ID, useValue: 'fr' },
        provideContentSnapshots({ fr, en: { ...fr, locale: 'en' } }),
      ],
    });
    const fixture: ComponentFixture<HomePageComponent> = TestBed.createComponent(HomePageComponent);
    await fixture.whenStable();
    return fixture;
  }

  /** Title and description of the document, and of its card. */
  const metadata = (): (string | null | undefined)[] => [
    document.title,
    ...['meta[name="description"]', 'meta[property="og:title"]'].map((selector: string) =>
      document.head.querySelector(selector)?.getAttribute('content'),
    ),
  ];

  it('writes the title and the description of the site, or those of the owner', async (): Promise<void> => {
    const page: ComponentFixture<HomePageComponent> = await render(snapshot);
    expect(metadata()).toEqual([
      'Valentin Fortin — Développeur web fullstack',
      'Valentin Fortin, développeur web fullstack à Blois : projets, parcours et compétences, d’Angular à Django.',
      'Valentin Fortin — Développeur web fullstack',
    ]);
    page.destroy();
    TestBed.resetTestingModule();
    await render({ ...snapshot, site });
    expect(metadata()).toEqual([
      'Accueil de l’exemple',
      'Description de l’exemple.',
      'Accueil de l’exemple',
    ]);
  });

  it('hands the texts, the CV and the availability of the owner over to the contact', async (): Promise<void> => {
    const page: ComponentFixture<HomePageComponent> = await render({ ...snapshot, site });
    const [block]: DeferBlockFixture[] = await page.getDeferBlocks();
    await block?.render(DeferBlockState.Complete);
    await page.whenStable();
    const contact: ContactSectionComponent = page.debugElement.query(
      By.directive(ContactSectionComponent),
    ).componentInstance;
    expect(contact.texts()).toEqual({
      title: 'Écrivez-moi',
      intro: 'Une question\u00a0?',
      send: 'Envoyer\u00a0!',
      sentTitle: 'C’est parti',
      subjectJob: null,
      subjectProject: null,
      subjectOther: 'Une autre raison',
    });
    expect(contact.cv()?.href).toBe('/media/cv.pdf');
    expect(contact.availability()).toBe('Disponible dès maintenant');
  });

  it('leaves the contact to the hero of a phone under a label that the header cannot hold', async (): Promise<void> => {
    const hero = async (copy: object): Promise<boolean> => {
      const page: ComponentFixture<HomePageComponent> = await render({
        ...snapshot,
        site: { ...site, copy },
      });
      const { contactOnPhone }: HeroSectionComponent = page.debugElement.query(
        By.directive(HeroSectionComponent),
      ).componentInstance;
      TestBed.resetTestingModule();
      return contactOnPhone();
    };
    expect(await hero({})).toBe(false);
    expect(await hero({ 'hero.contact': 'Écrire' })).toBe(false);
    expect(await hero({ 'hero.contact': 'Prendre contact' })).toBe(true);
  });

  it('keeps the height of the placeholder until the contact is laid out', async (): Promise<void> => {
    // jsdom lays nothing out: the height is the moment the browser would have measured the contact.
    const height: ReturnType<typeof vi.spyOn> = vi
      .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
      .mockReturnValue(0);
    const fixture: ComponentFixture<HomePageComponent> = await render(snapshot);
    const root: HTMLElement = fixture.nativeElement;
    const end: HTMLElement | null | undefined = root.querySelector('#contact')?.parentElement;
    expect(end?.className).toBe('min-h-screen');

    height.mockReturnValue(636);
    const [contact]: DeferBlockFixture[] = await fixture.getDeferBlocks();
    await contact?.render(DeferBlockState.Complete);
    await fixture.whenStable();
    expect(end?.querySelector('contact-section')).not.toBeNull();
    expect(end?.className).toBe('');
  });
});

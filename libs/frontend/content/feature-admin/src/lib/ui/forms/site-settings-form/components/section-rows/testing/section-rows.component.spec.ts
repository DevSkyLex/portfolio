import {
  Component,
  LOCALE_ID,
  signal,
  viewChild,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { form, type FieldTree } from '@angular/forms/signals';
import { provideRouter } from '@angular/router';
import {
  toSiteSettingsDraft,
  type AdminSiteSection,
  type SiteSectionDraft,
  type SiteSettingsDraft,
  type SiteSectionKey,
} from '@vfortin/content-web-data-access/admin';
import {
  siteSections,
  siteSettings,
} from '@internal/content-web-feature-admin/lib/testing/site-settings';
import { SectionRowsComponent } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/components/section-rows/section-rows.component';

/**
 * Class HostComponent
 * @class HostComponent
 *
 * @description
 * Form of the settings around the rows.
 */
@Component({
  imports: [SectionRowsComponent],
  template: `<content-section-rows
    [sections]="page.sections"
    [today]="page.copy['timeline.today']"
    [pending]="pending()"
    (contactRequested)="requests.push('contact')"
  />`,
})
class HostComponent {
  // #region Properties
  /**
   * Property model
   * @readonly
   *
   * @description
   * Values of the form.
   *
   * @type {WritableSignal<SiteSettingsDraft>}
   */
  public readonly model: WritableSignal<SiteSettingsDraft> = signal<SiteSettingsDraft>(
    toSiteSettingsDraft(siteSettings()),
  );

  /**
   * Property page
   * @readonly
   *
   * @description
   * The form.
   *
   * @type {FieldTree<SiteSettingsDraft, string | number, 'writable'>}
   */
  public readonly page: FieldTree<SiteSettingsDraft, string | number, 'writable'> = form(
    this.model,
  );

  /**
   * Property pending
   * @readonly
   *
   * @description
   * Whether a save is running.
   *
   * @type {WritableSignal<boolean>}
   */
  public readonly pending: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property requests
   * @readonly
   *
   * @description
   * Requests for the texts of the contact.
   *
   * @type {string[]}
   */
  public readonly requests: string[] = [];

  /**
   * Property rows
   * @readonly
   *
   * @description
   * The rows.
   *
   * @type {Signal<SectionRowsComponent>}
   */
  public readonly rows: Signal<SectionRowsComponent> =
    viewChild.required<SectionRowsComponent>(SectionRowsComponent);
  // #endregion
}

/**
 * Interface Opened
 *
 * @description
 * Harness of the rendered rows.
 */
interface Opened {
  readonly host: HostComponent;
  readonly root: HTMLElement;
  readonly settle: () => Promise<void>;
}

/**
 * Function open
 *
 * @description
 * Renders the rows in an administration.
 *
 * @param {Partial<Record<SiteSectionKey, Partial<AdminSiteSection>>>} [overrides] - Changed sections.
 * @param {string} [locale='fr'] - Language of the administration.
 *
 * @returns {Promise<Opened>} Harness.
 */
async function open(
  overrides: Partial<Record<SiteSectionKey, Partial<AdminSiteSection>>> = {},
  locale: string = 'fr',
): Promise<Opened> {
  TestBed.configureTestingModule({
    providers: [{ provide: LOCALE_ID, useValue: locale }, provideRouter([])],
  });
  const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
  const root: HTMLElement = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  fixture.componentInstance.model.set(
    toSiteSettingsDraft(siteSettings({ sections: siteSections(overrides) })),
  );
  const settle = async (): Promise<void> => {
    await fixture.whenStable();
  };
  await settle();
  return { host: fixture.componentInstance, root, settle };
}

/**
 * Function heads
 *
 * @description
 * What the rows say, in their order.
 *
 * @param {HTMLElement} root - Rows.
 *
 * @returns {(string | undefined)[]} Texts.
 */
const heads = (root: HTMLElement): (string | undefined)[] =>
  [...root.querySelectorAll('[id$="-toggle"]')].map((row: Element): string | undefined =>
    row.textContent?.replace(/\s+/g, ' ').trim(),
  );

/**
 * Function part
 *
 * @description
 * Element of a row, by the end of its id.
 *
 * @param {HTMLElement} root - Rows.
 * @param {SiteSectionKey} key - Section.
 * @param {string} name - End of the id.
 *
 * @returns {HTMLElement} The element.
 */
function part(root: HTMLElement, key: SiteSectionKey, name: string): HTMLElement {
  const found: HTMLElement | null = root.querySelector<HTMLElement>(
    `#edit-site-section-${key}-${name}`,
  );
  if (!found) throw new Error(`${name} missing in ${key}`);
  return found;
}

describe('SectionRowsComponent', (): void => {
  afterEach((): void => document.body.replaceChildren());

  it('names a section as the site shows it, and sums up only what differs', async (): Promise<void> => {
    const { root } = await open({
      projects: { title: { fr: 'Travaux', en: 'Work' } },
      skills: { menu: { fr: 'Métier', en: 'Craft' } },
      about: { visible: false },
    });
    // A new title does not rename the menu: the row says it.
    expect(heads(root)).toEqual([
      'Travaux Menu : Projets',
      'Ce que je fais Menu : Métier',
      'À propos Masquée',
      'Parcours',
      'Questions fréquentes Pied de page : FAQ',
      'Contact Toujours affichée, en dernier',
    ]);
  });

  it('names them in English in the English administration', async (): Promise<void> => {
    const { root } = await open({ projects: { title: { fr: 'Travaux', en: 'Work' } } }, 'en-US');
    expect(heads(root)[0]).toMatch(/^Work .*Projects$/);
    expect(heads(root)[3]).toBe('Journey');
  });

  it('keeps the contact last and shown: it has neither grip nor switch', async (): Promise<void> => {
    const { root } = await open();
    expect(root.querySelectorAll('[id$="-handle"]')).toHaveLength(5);
    expect(root.querySelectorAll('[role="switch"]')).toHaveLength(5);
    expect(root.querySelector('#edit-site-section-contact-handle')).toBeNull();
    expect(root.querySelector('#edit-site-section-contact-visible')).toBeNull();
  });

  it('moves a section with the arrows of its grip, which keeps the focus', async (): Promise<void> => {
    const { host, root, settle } = await open();
    const order = (): readonly SiteSectionKey[] =>
      host.model().sections.map((section: SiteSectionDraft): SiteSectionKey => section.key);
    const press = async (key: SiteSectionKey, arrow: string): Promise<void> => {
      const grip: HTMLElement = part(root, key, 'handle');
      grip.focus();
      grip.dispatchEvent(new KeyboardEvent('keydown', { key: arrow, bubbles: true }));
      await settle();
    };
    await press('projects', 'ArrowDown');
    expect(order()).toEqual(['skills', 'projects', 'about', 'journey', 'faq', 'contact']);
    expect(document.activeElement).toBe(part(root, 'projects', 'handle'));
    expect(host.page.sections().dirty()).toBe(true);
    // The last movable row does not pass the contact.
    await press('faq', 'ArrowDown');
    expect(order().at(-1)).toBe('contact');
    host.pending.set(true);
    await settle();
    expect(part(root, 'faq', 'handle').hasAttribute('disabled')).toBe(true);
  });

  it('hides a section with its switch, named after it', async (): Promise<void> => {
    const { host, root, settle } = await open();
    const toggle: HTMLElement = part(root, 'journey', 'visible');
    expect(toggle.getAttribute('aria-label')).toBe('Afficher sur l’accueil\u00a0: Parcours');
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    toggle.click();
    await settle();
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(heads(root)[3]).toBe('Parcours Masquée');
    expect(host.model().sections[3]?.visible).toBe(false);
  });

  it('offers the link of the projects and of the questions, and the end of a job in the journey', async (): Promise<void> => {
    const { root } = await open();
    expect(
      ['link-fr', 'today-fr'].map((name: string): (string | undefined)[] =>
        [...root.querySelectorAll(`[id^="edit-site-section-"][id$="-${name}"]`)].map(
          (field: Element): string | undefined =>
            field.id.replace('edit-site-section-', '').replace(`-${name}`, ''),
        ),
      ),
    ).toEqual([['projects', 'faq'], ['journey']]);
    expect(part(root, 'contact', 'intro-fr').getAttribute('placeholder')).toBe(
      'Pour un poste, une mission ou une question.',
    );
    expect(part(root, 'projects', 'intro-fr').getAttribute('placeholder') ?? '').toBe('');
  });

  it('leads to what fills each section, whose name ends the link', async (): Promise<void> => {
    const { host, root } = await open();
    expect(
      [...root.querySelectorAll('a')].map((link: HTMLAnchorElement): (string | null)[] => [
        link.textContent?.replace(/\s+/g, ' ').trim() ?? null,
        link.getAttribute('href'),
      ]),
    ).toEqual([
      ['Modifier son contenu : Projets', '/admin/articles'],
      ['Modifier son contenu : Ce que je fais', '/admin/skills'],
      ['Modifier son contenu : À propos', '/admin/information'],
      ['Modifier son contenu : Parcours', '/admin/experiences'],
      ['Modifier son contenu : Questions fréquentes', '/admin/faq'],
    ]);
    // Those of the contact are on the same page: the form opens their tab.
    root.querySelector<HTMLButtonElement>('button[data-slot="section-content"]')?.click();
    expect(host.requests).toEqual(['contact']);
  });
});

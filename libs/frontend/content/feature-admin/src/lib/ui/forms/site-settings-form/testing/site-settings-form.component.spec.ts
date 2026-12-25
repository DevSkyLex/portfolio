import type { Mock } from 'vitest';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  LOCALE_ID,
  signal,
  viewChild,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  toSiteSettingsDraft,
  type AdminMedia,
  type AdminSiteSettings,
  type SiteSettingsDraft,
} from '@vfortin/content-web-data-access/admin';
import { ConfirmDialogService, TabsDirective, ToastService } from '@vfortin/ui';
import type { SiteTab } from '@internal/content-web-feature-admin/lib/models/site-tab/site-tab.type';
import {
  siteDocument,
  siteSettings,
} from '@internal/content-web-feature-admin/lib/testing/site-settings';
import type { SiteFileUpload } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/models/site-file-upload.type';
import { SiteSettingsFormComponent } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/site-settings-form.component';
import type { ServerFieldError } from '@internal/content-web-feature-admin/lib/utils/sent-field-error/sent-field-error.utils';

/**
 * Class HostComponent
 * @class HostComponent
 *
 * @description
 * Page around the form: it hands the stored values, the upload and the errors, and keeps what the form sends.
 */
@Component({
  imports: [SiteSettingsFormComponent, TabsDirective],
  template: `<div uiTabs [value]="tab()">
    <content-site-settings-form
      [values]="values()"
      [media]="media()"
      [upload]="upload"
      [serverErrors]="errors()"
      [(tab)]="tab"
      (submitted)="sent.push($event)"
      (tabRequested)="requests.push($event)"
    />
  </div>`,
})
class HostComponent {
  // #region Properties
  /** Stored values. */
  public readonly values: WritableSignal<SiteSettingsDraft> = signal<SiteSettingsDraft>(
    toSiteSettingsDraft(siteSettings()),
  );

  /** Files of the stored values. */
  public readonly media: WritableSignal<readonly AdminMedia[]> = signal<readonly AdminMedia[]>([]);

  /** Tab shown. */
  public readonly tab: WritableSignal<SiteTab> = signal<SiteTab>('home');

  /** Errors of the service. */
  public readonly errors: WritableSignal<readonly ServerFieldError[]> = signal<
    readonly ServerFieldError[]
  >([]);

  /** Upload of the page. */
  public readonly upload: Mock<SiteFileUpload> = vi.fn<SiteFileUpload>();

  /** Values that the form sent. */
  public readonly sent: SiteSettingsDraft[] = [];

  /** Tabs that the form asked for. */
  public readonly requests: SiteTab[] = [];

  /** The form. */
  public readonly form: Signal<SiteSettingsFormComponent> =
    viewChild.required<SiteSettingsFormComponent>(SiteSettingsFormComponent);
  // #endregion
}

/**
 * Interface Opened
 *
 * @description
 * Harness of the rendered form.
 */
interface Opened {
  readonly host: HostComponent;
  readonly root: HTMLElement;
  readonly confirm: Mock<ConfirmDialogService['confirm']>;
  readonly settle: () => Promise<void>;
}

/**
 * Function open
 *
 * @description
 * Renders the form of stored settings in the French administration.
 *
 * @param {Partial<AdminSiteSettings>} [stored] - What they change.
 * @param {SiteTab} [tab='home'] - Tab shown.
 *
 * @returns {Promise<Opened>} Harness.
 */
async function open(
  stored: Partial<AdminSiteSettings> = {},
  tab: SiteTab = 'home',
): Promise<Opened> {
  const confirm: Mock<ConfirmDialogService['confirm']> = vi
    .fn<ConfirmDialogService['confirm']>()
    .mockResolvedValue(true);
  TestBed.configureTestingModule({
    providers: [
      { provide: LOCALE_ID, useValue: 'fr' },
      { provide: ConfirmDialogService, useValue: { confirm } },
      provideRouter([]),
    ],
  });
  const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
  const root: HTMLElement = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  const settings: AdminSiteSettings = siteSettings(stored);
  fixture.componentInstance.values.set(toSiteSettingsDraft(settings));
  fixture.componentInstance.media.set(settings.media);
  fixture.componentInstance.tab.set(tab);
  const settle = async (): Promise<void> => {
    await fixture.whenStable();
  };
  await settle();
  return { host: fixture.componentInstance, root, confirm, settle };
}

/**
 * Function field
 *
 * @description
 * Field of the form by its id.
 *
 * @param {Opened} form - Harness.
 * @param {string} id - Id, without its `edit-site-`.
 *
 * @returns {HTMLInputElement} The field.
 */
function field(form: Opened, id: string): HTMLInputElement {
  const found: HTMLInputElement | null = form.root.querySelector<HTMLInputElement>(
    `#edit-site-${id}`,
  );
  if (!found) throw new Error(`${id} missing`);
  return found;
}

/**
 * Function type
 *
 * @description
 * Types a text into a field.
 *
 * @param {Opened} form - Harness.
 * @param {string} id - Field.
 * @param {string} value - Text.
 *
 * @returns {Promise<void>} Completion.
 */
async function type(form: Opened, id: string, value: string): Promise<void> {
  const target: HTMLInputElement = field(form, id);
  target.value = value;
  target.dispatchEvent(new Event('input'));
  await form.settle();
}

/**
 * Function choose
 *
 * @description
 * Chooses a file in a slot.
 *
 * @param {Opened} form - Harness.
 * @param {string} id - Slot: `cv-fr`, `cv-en` or `social`.
 * @param {File} file - File.
 *
 * @returns {Promise<void>} Completion.
 */
async function choose(form: Opened, id: string, file: File): Promise<void> {
  const picker: HTMLInputElement = field(form, `${id}-file`);
  Object.defineProperty(picker, 'files', { value: [file], configurable: true });
  picker.dispatchEvent(new Event('change'));
  await form.settle();
}

/**
 * Function hold
 *
 * @description
 * Makes the next upload wait for its answer.
 *
 * @param {Opened} form - Harness.
 *
 * @returns {(media: AdminMedia) => Promise<void>} Answers it.
 */
function hold(form: Opened): (media: AdminMedia) => Promise<void> {
  let resolve: (media: AdminMedia) => void = (): void => undefined;
  const upload: Promise<AdminMedia> = new Promise<AdminMedia>(
    (answer: (media: AdminMedia) => void): void => {
      resolve = answer;
    },
  );
  form.host.upload.mockReturnValue(upload);
  return async (media: AdminMedia): Promise<void> => {
    resolve(media);
    await upload;
    await form.settle();
  };
}

/**
 * Function button
 *
 * @description
 * Button of a part of the form by its text.
 *
 * @param {Element | null} part - Part.
 * @param {string} label - Text.
 *
 * @returns {HTMLButtonElement} The button.
 */
function button(part: Element | null, label: string): HTMLButtonElement {
  const found: HTMLButtonElement | undefined = [...(part?.querySelectorAll('button') ?? [])].find(
    (candidate: HTMLButtonElement): boolean => candidate.textContent?.trim() === label,
  );
  if (!found) throw new Error(`${label} missing`);
  return found;
}

/**
 * Function slot
 *
 * @description
 * Slot of a CV.
 *
 * @param {Opened} form - Harness.
 * @param {'fr' | 'en'} locale - Its language.
 *
 * @returns {Element | null} The slot.
 */
const slot = (form: Opened, locale: 'fr' | 'en'): Element | null =>
  field(form, `cv-${locale}-file`).closest('[data-slot="document-slot"]');

/** Titles and reasons of the toasts. */
const toasts: () => (string | undefined)[][] = (): (string | undefined)[][] =>
  TestBed.inject<ToastService>(ToastService)
    .toasts()
    .map((toast): (string | undefined)[] => [toast.message, toast.description]);

/** A PDF of the owner. */
const PDF: File = new File(['%PDF'], 'cv.pdf', { type: 'application/pdf' });

/** Settings that hold a French CV. */
const WITH_CV: Partial<AdminSiteSettings> = {
  cv: { fr: 'stored', en: null },
  media: [siteDocument('stored')],
};

describe('SiteSettingsFormComponent', (): void => {
  afterEach((): void => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it('shows in each empty field, and in both languages, the text that the site uses', async (): Promise<void> => {
    const form: Opened = await open({ copy: { 'hero.hello': { fr: 'Bonjour', en: 'Hello' } } });
    expect(field(form, 'hero-titleFirst-fr').placeholder).toBe('Développeur web');
    expect(field(form, 'hero-titleFirst-en').placeholder).toBe('Full-stack web');
    expect(field(form, 'hero-titleFirst-fr').value).toBe('');
    expect(field(form, 'hero-hello-fr').value).toBe('Bonjour');
  });

  it('sends the values of the four tabs together', async (): Promise<void> => {
    const form: Opened = await open(WITH_CV);
    await type(form, 'hero-titleFirst-fr', 'Bâtisseur');
    await type(form, 'hero-titleFirst-en', 'Builder');
    await type(form, 'notFound-title-fr', 'Perdu ?');
    await type(form, 'notFound-title-en', 'Lost?');
    await type(form, 'page-home-title-fr', 'Accueil');
    await type(form, 'page-home-title-en', 'Home');
    await type(form, 'availability-fr', 'Disponible');
    await type(form, 'availability-en', 'Available');
    expect(form.host.form().dirty()).toBe(true);
    form.host.form().submit();
    expect(form.host.sent).toHaveLength(1);
    expect(form.host.sent[0]).toMatchObject({
      copy: {
        'hero.titleFirst': { fr: 'Bâtisseur', en: 'Builder' },
        'notFound.title': { fr: 'Perdu ?', en: 'Lost?' },
        'seo.home.title': { fr: 'Accueil', en: 'Home' },
      },
      cv: { fr: 'stored', en: '' },
      availability: { fr: 'Disponible', en: 'Available' },
    });
  });

  it('refuses a text in one language: it opens its tab and its row, and focuses the missing one', async (): Promise<void> => {
    const form: Opened = await open({}, 'cv');
    await type(form, 'section-faq-link-fr', 'Toutes les réponses');
    expect(form.host.form().failedTabs()).toEqual([]);
    form.host.form().submit();
    await form.settle();
    expect(form.host.sent).toEqual([]);
    expect(form.host.tab()).toBe('home');
    expect(form.host.form().failedTabs()).toEqual(['home']);
    expect(field(form, 'section-faq-toggle').getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(field(form, 'section-faq-link-en'));
    expect(form.root.textContent).toContain('Ajoutez la version anglaise, ou videz le français.');
    await type(form, 'section-faq-link-en', 'All answers');
    expect(form.host.form().failedTabs()).toEqual([]);
  });

  it('stays on the tab of the owner when it holds an error too', async (): Promise<void> => {
    const form: Opened = await open({}, 'seo');
    await type(form, 'hero-hello-fr', 'Bonjour');
    await type(form, 'page-privacy-title-en', 'Privacy');
    form.host.form().submit();
    await form.settle();
    expect(form.host.tab()).toBe('seo');
    expect(form.host.form().failedTabs()).toEqual(['home', 'seo']);
    expect(document.activeElement).toBe(field(form, 'page-privacy-title-fr'));
  });

  it('sends a chosen PDF, and saves only once it holds it', async (): Promise<void> => {
    const form: Opened = await open({}, 'cv');
    const answer: (media: AdminMedia) => Promise<void> = hold(form);
    await choose(form, 'cv-fr', PDF);
    expect(form.host.upload).toHaveBeenCalledExactlyOnceWith(PDF);
    expect(form.host.form().uploading()).toBe(true);
    expect(slot(form, 'fr')?.textContent).toContain('Envoi…');
    form.host.form().submit();
    expect(form.host.sent).toEqual([]);
    await answer(siteDocument('new'));
    expect(form.host.form().uploading()).toBe(false);
    expect(slot(form, 'fr')?.querySelector('a')?.getAttribute('href')).toBe('/media/new.pdf');
    form.host.form().submit();
    expect(form.host.sent[0]?.cv).toEqual({ fr: 'new', en: '' });
  });

  it('drops the answer of a file that the owner removed meanwhile', async (): Promise<void> => {
    const form: Opened = await open(WITH_CV, 'cv');
    const answer: (media: AdminMedia) => Promise<void> = hold(form);
    await choose(form, 'cv-fr', PDF);
    button(slot(form, 'fr'), 'Retirer').click();
    await form.settle();
    expect(form.host.form().uploading()).toBe(false);
    await answer(siteDocument('new'));
    form.host.form().submit();
    expect(form.host.sent[0]?.cv).toEqual({ fr: '', en: '' });
  });

  it('keeps the current file and says why when another is refused', async (): Promise<void> => {
    const form: Opened = await open(WITH_CV, 'cv');
    await choose(form, 'cv-fr', new File(['x'], 'notes.txt', { type: 'text/plain' }));
    expect(form.host.upload).not.toHaveBeenCalled();
    form.host.upload.mockRejectedValue(
      new HttpErrorResponse({ status: 415, error: { code: 'content.media-unsupported' } }),
    );
    await choose(form, 'cv-fr', PDF);
    await form.settle();
    expect(toasts()).toEqual([
      ['«\u00a0notes.txt\u00a0» n’est pas un fichier PDF.', undefined],
      ['Le PDF n’a pas été envoyé.', 'Le fichier n’est pas un PDF lisible.'],
    ]);
    expect(slot(form, 'fr')?.querySelector('a')?.getAttribute('href')).toBe('/media/stored.pdf');
    expect(form.host.form().dirty()).toBe(false);
  });

  it('says which CV each version of the site opens', async (): Promise<void> => {
    const form: Opened = await open({}, 'cv');
    expect(slot(form, 'en')?.textContent).toContain(
      'Sans lui, la version anglaise du site ouvre le CV français.',
    );
    expect(slot(form, 'fr')?.textContent).not.toContain('Sans lui');
    // French does not fall back on English: worth a word once only the English one is there.
    form.host.media.set([siteDocument('english')]);
    form.host.values.set(toSiteSettingsDraft(siteSettings({ cv: { fr: null, en: 'english' } })));
    await form.settle();
    expect(slot(form, 'fr')?.textContent).toContain(
      'Sans lui, la version française du site n’a pas de CV.',
    );
  });

  it('puts the errors of the service on their fields until they change', async (): Promise<void> => {
    const form: Opened = await open(WITH_CV, 'texts');
    await type(form, 'availability-fr', 'Disponible');
    await type(form, 'availability-en', 'Available');
    form.host.form().submit();
    form.host.errors.set([
      { field: 'availability.en', message: 'Texte refusé.' },
      { field: 'cv.fr', message: 'Fichier refusé.' },
    ]);
    await form.settle();
    expect(form.host.tab()).toBe('cv');
    expect(form.host.form().failedTabs()).toEqual(['cv']);
    expect(form.root.textContent).toContain('Texte refusé.');
    expect(document.activeElement).toBe(button(slot(form, 'fr'), 'Remplacer'));
    await type(form, 'availability-en', 'Free');
    button(slot(form, 'fr'), 'Retirer').click();
    await form.settle();
    expect(form.host.form().failedTabs()).toEqual([]);
    expect(form.root.textContent).not.toContain('refusé');
  });

  it('gives the stored values back once the owner confirms', async (): Promise<void> => {
    const form: Opened = await open({ copy: { 'hero.hello': { fr: 'Bonjour', en: 'Hello' } } });
    await type(form, 'hero-hello-fr', 'Salut');
    form.confirm.mockResolvedValueOnce(false);
    button(form.root, 'Abandonner').click();
    await form.settle();
    expect(field(form, 'hero-hello-fr').value).toBe('Salut');
    button(form.root, 'Abandonner').click();
    await form.settle();
    expect(field(form, 'hero-hello-fr').value).toBe('Bonjour');
    expect(form.host.form().dirty()).toBe(false);
  });

  it('forgets a refused save once its changes are given up', async (): Promise<void> => {
    const form: Opened = await open({}, 'cv');
    await type(form, 'availability-fr', 'Disponible');
    await type(form, 'availability-en', 'Available');
    form.host.form().submit();
    form.host.errors.set([
      { field: 'availability.en', message: 'Texte refusé.' },
      // This one had not changed: giving up the changes does not correct it.
      { field: 'cv.fr', message: 'Fichier refusé.' },
    ]);
    await form.settle();
    expect(form.root.textContent).toContain('Texte refusé.');
    expect(form.root.textContent).toContain('Fichier refusé.');
    button(form.root, 'Abandonner').click();
    await form.settle();
    expect(form.root.textContent).not.toContain('Fichier refusé.');
    await type(form, 'availability-fr', 'Disponible');
    // The English text is still to come: nothing says that it is missing before the owner has left it.
    expect(form.root.querySelector('[aria-invalid="true"]')).toBeNull();
    expect(form.host.form().failedTabs()).toEqual([]);
  });

  it('previews a shared link with the title of the owner, else the one of the site', async (): Promise<void> => {
    const form: Opened = await open({}, 'seo');
    const card = (): string | null | undefined =>
      form.root.querySelector('content-social-preview')?.textContent;
    expect(card()).toContain('Valentin Fortin — Développeur web fullstack');
    await type(form, 'page-home-title-fr', 'Un portfolio');
    expect(card()).toContain('Un portfolio');
    expect(card()).not.toContain('Valentin Fortin — Développeur web fullstack');
  });

  it('brings what Tab reaches clear of the bars, but neither the panel nor the save bar', async (): Promise<void> => {
    const form: Opened = await open({}, 'seo');
    await type(form, 'page-home-title-fr', 'Un portfolio');
    const shown: Element[] = [];
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (
      this: Element,
    ): void {
      shown.push(this);
    });
    const description: HTMLElement = field(form, 'page-home-description-fr');
    const panel: HTMLElement | null = description.closest<HTMLElement>('[role="tabpanel"]');
    const release = (shiftKey: boolean): KeyboardEvent =>
      new KeyboardEvent('keyup', { key: 'Tab', shiftKey, bubbles: true });
    for (const reached of [description, panel, button(form.root, 'Abandonner')]) {
      reached?.dispatchEvent(release(false));
      reached?.dispatchEvent(release(true));
    }
    expect(panel).not.toBeNull();
    expect(shown).toEqual([description, description]);
  });

  it('asks for the tab that holds the texts of the contact', async (): Promise<void> => {
    const form: Opened = await open();
    form.root.querySelector<HTMLButtonElement>('button[data-slot="section-content"]')?.click();
    expect(form.host.requests).toEqual(['texts']);
  });
});

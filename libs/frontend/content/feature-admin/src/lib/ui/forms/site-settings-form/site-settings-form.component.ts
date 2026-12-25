import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  LOCALE_ID,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
  untracked,
  viewChild,
  type InputSignal,
  type InputSignalWithTransform,
  type ModelSignal,
  type OutputEmitterRef,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import {
  FormField,
  applyEach,
  disabled,
  form,
  validate,
  type FieldState,
  type FieldTree,
} from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import {
  SITE_COPY_LIMITS,
  SITE_SETTINGS_LIMITS,
  type AdminMedia,
  type BilingualText,
  type SiteSettingsDraft,
  type SiteCopyKey,
} from '@vfortin/content-web-data-access/admin';
import {
  ConfirmDialogService,
  FieldComponent,
  FieldSetDirective,
  SaveBarComponent,
  SETTINGS_SECTION,
  TabsContentDirective,
  TileDirective,
  ToastService,
  focusFirstError,
  type ContentLocale,
} from '@vfortin/ui';
import { INLINE_LINK } from '@internal/content-web-feature-admin/lib/constants/inline-link.constants';
import { SEO_PREVIEW_SITE } from '@internal/content-web-feature-admin/lib/constants/seo-preview-site.constants';
import { SITE_COPY_DEFAULTS } from '@internal/content-web-feature-admin/lib/constants/site-copy-defaults.constants';
import { SITE_COPY_FIELDS } from '@internal/content-web-feature-admin/lib/constants/site-copy-fields.constants';
import type { SiteFile } from '@internal/content-web-feature-admin/lib/models/site-file/site-file.type';
import type { SiteTab } from '@internal/content-web-feature-admin/lib/models/site-tab/site-tab.type';
import type { SocialPreview } from '@internal/content-web-feature-admin/lib/models/social-preview/social-preview.interface';
import { BilingualFieldComponent } from '@internal/content-web-feature-admin/lib/ui/components/bilingual-field/bilingual-field.component';
import { ImageSlotComponent } from '@internal/content-web-feature-admin/lib/ui/components/image-slot/image-slot.component';
import { SocialPreviewComponent } from '@internal/content-web-feature-admin/lib/ui/components/social-preview/social-preview.component';
import { TechPickerComponent } from '@internal/content-web-feature-admin/lib/ui/components/tech-picker/tech-picker.component';
import { AvailabilityFieldsComponent } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/components/availability-fields/availability-fields.component';
import { DocumentSlotComponent } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/components/document-slot/document-slot.component';
import { PageRowsComponent } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/components/page-rows/page-rows.component';
import { SectionRowsComponent } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/components/section-rows/section-rows.component';
import type { SiteFileUpload } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/models/site-file-upload.type';
import {
  bilingualText,
  type BilingualTextRules,
} from '@internal/content-web-feature-admin/lib/utils/bilingual-text/bilingual-text.utils';
import {
  documentFileError,
  documentUploadError,
} from '@internal/content-web-feature-admin/lib/utils/document-file/document-file.utils';
import { imageFileError } from '@internal/content-web-feature-admin/lib/utils/image-file/image-file.utils';
import { mediaUploadError } from '@internal/content-web-feature-admin/lib/utils/media-upload-error/media-upload-error.utils';
import {
  sentFieldError,
  type FieldError,
  type ServerFieldError,
} from '@internal/content-web-feature-admin/lib/utils/sent-field-error/sent-field-error.utils';
import { SITE_TABS } from '@internal/content-web-feature-admin/lib/utils/site-tab-query/site-tab-query.utils';
import { showsTextError } from '@internal/content-web-feature-admin/lib/utils/text-errors/text-errors.utils';

/**
 * Component SiteSettingsFormComponent
 * @class SiteSettingsFormComponent
 *
 * @description
 * « Site » form: one set of values over four panels of the tabs that the page puts in its header (`uiTabs` must
 * enclose both), and one save bar. Each empty text shows, in grey, the one that the site uses meanwhile. It
 * sends the files itself, through the upload of the page, and emits the values; the page saves them with
 * `If-Match`. A refused save shows the tab, then the row, of the first error.
 */
@Component({
  selector: 'content-site-settings-form',
  imports: [
    AvailabilityFieldsComponent,
    BilingualFieldComponent,
    DocumentSlotComponent,
    FieldComponent,
    FieldSetDirective,
    FormField,
    ImageSlotComponent,
    PageRowsComponent,
    RouterLink,
    SaveBarComponent,
    SectionRowsComponent,
    SocialPreviewComponent,
    TabsContentDirective,
    TechPickerComponent,
    TileDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './site-settings-form.component.html',
})
export class SiteSettingsFormComponent {
  // #region Properties
  /**
   * Property values
   * @readonly
   *
   * @description
   * Stored values; a new object resets the form.
   *
   * @type {InputSignal<SiteSettingsDraft>}
   */
  public readonly values: InputSignal<SiteSettingsDraft> = input.required<SiteSettingsDraft>();

  /**
   * Property media
   * @readonly
   *
   * @description
   * Files of the stored values.
   *
   * @type {InputSignal<readonly AdminMedia[]>}
   */
  public readonly media: InputSignal<readonly AdminMedia[]> =
    input.required<readonly AdminMedia[]>();

  /**
   * Property tab
   * @readonly
   *
   * @description
   * Tab shown; a refused save changes it.
   *
   * @type {ModelSignal<SiteTab>}
   */
  public readonly tab: ModelSignal<SiteTab> = model.required<SiteTab>();

  /**
   * Property upload
   * @readonly
   *
   * @description
   * Upload supplied by the page.
   *
   * @type {InputSignal<SiteFileUpload | null>}
   */
  public readonly upload: InputSignal<SiteFileUpload | null> = input<SiteFileUpload | null>(null);

  /**
   * Property pending
   * @readonly
   *
   * @description
   * Whether a save is running; the fields and the save button are disabled meanwhile.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly pending: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property serverErrors
   * @readonly
   *
   * @description
   * Field errors of the last save, by path in the form (`siteSettingsErrors`).
   *
   * @type {InputSignal<readonly ServerFieldError[]>}
   */
  public readonly serverErrors: InputSignal<readonly ServerFieldError[]> = input<
    readonly ServerFieldError[]
  >([]);

  /**
   * Property submitted
   * @readonly
   *
   * @description
   * Valid values to save.
   *
   * @type {OutputEmitterRef<SiteSettingsDraft>}
   */
  public readonly submitted: OutputEmitterRef<SiteSettingsDraft> = output<SiteSettingsDraft>();

  /**
   * Property tabRequested
   * @readonly
   *
   * @description
   * A tab that the owner opens from the form: the control they used leaves with its panel, so the page gives
   * the focus to the tab.
   *
   * @type {OutputEmitterRef<SiteTab>}
   */
  public readonly tabRequested: OutputEmitterRef<SiteTab> = output<SiteTab>();

  /**
   * Property settings
   * @readonly
   *
   * @description
   * Section layout classes.
   *
   * @type {typeof SETTINGS_SECTION}
   */
  protected readonly settings: typeof SETTINGS_SECTION = SETTINGS_SECTION;

  /**
   * Property inlineLink
   * @readonly
   *
   * @description
   * Classes of a link within a sentence.
   *
   * @type {string}
   */
  protected readonly inlineLink: string = INLINE_LINK;

  /**
   * Property fields
   * @readonly
   *
   * @description
   * Replaceable texts of each tile.
   *
   * @type {typeof SITE_COPY_FIELDS}
   */
  protected readonly fields: typeof SITE_COPY_FIELDS = SITE_COPY_FIELDS;

  /**
   * Property defaults
   * @readonly
   *
   * @description
   * Texts of the site.
   *
   * @type {typeof SITE_COPY_DEFAULTS}
   */
  protected readonly defaults: typeof SITE_COPY_DEFAULTS = SITE_COPY_DEFAULTS;

  /**
   * Property copyLimits
   * @readonly
   *
   * @description
   * Longest replaceable texts.
   *
   * @type {typeof SITE_COPY_LIMITS}
   */
  protected readonly copyLimits: typeof SITE_COPY_LIMITS = SITE_COPY_LIMITS;

  /**
   * Property limits
   * @readonly
   *
   * @description
   * Other limits of the settings.
   *
   * @type {typeof SITE_SETTINGS_LIMITS}
   */
  protected readonly limits: typeof SITE_SETTINGS_LIMITS = SITE_SETTINGS_LIMITS;

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Language of the administration, for the preview of a shared link.
   *
   * @type {ContentLocale}
   */
  protected readonly locale: ContentLocale = inject<string>(LOCALE_ID).startsWith('en')
    ? 'en'
    : 'fr';

  /**
   * Property host
   * @readonly
   *
   * @description
   * Host element, searched for the first field in error.
   *
   * @type {HTMLElement}
   */
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Injector of the focus on the first error, once its tab and its row are rendered.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);

  /**
   * Property confirmations
   * @readonly
   *
   * @description
   * Confirmation dialog of « Abandonner ».
   *
   * @type {ConfirmDialogService}
   */
  private readonly confirmations: ConfirmDialogService =
    inject<ConfirmDialogService>(ConfirmDialogService);

  /**
   * Property toasts
   * @readonly
   *
   * @description
   * Notices of a refused file or a failed upload.
   *
   * @type {ToastService}
   */
  private readonly toasts: ToastService = inject<ToastService>(ToastService);

  /**
   * Property sectionRows
   * @readonly
   *
   * @description
   * Sections of the « Accueil » tab.
   *
   * @type {Signal<SectionRowsComponent | undefined>}
   */
  private readonly sectionRows: Signal<SectionRowsComponent | undefined> =
    viewChild<SectionRowsComponent>(SectionRowsComponent);

  /**
   * Property pageRows
   * @readonly
   *
   * @description
   * Pages of the « Référencement » tab.
   *
   * @type {Signal<PageRowsComponent | undefined>}
   */
  private readonly pageRows: Signal<PageRowsComponent | undefined> =
    viewChild<PageRowsComponent>(PageRowsComponent);

  /**
   * Property sentValues
   * @readonly
   *
   * @description
   * Values of the last submission, to attach server errors while a field still holds them.
   *
   * @type {WritableSignal<SiteSettingsDraft | null>}
   */
  private readonly sentValues: WritableSignal<SiteSettingsDraft | null> =
    signal<SiteSettingsDraft | null>(null);

  /**
   * Property uploaded
   * @readonly
   *
   * @description
   * Files sent since the page opened, that the stored values do not hold yet.
   *
   * @type {WritableSignal<ReadonlyMap<string, AdminMedia>>}
   */
  private readonly uploaded: WritableSignal<ReadonlyMap<string, AdminMedia>> = signal<
    ReadonlyMap<string, AdminMedia>
  >(new Map<string, AdminMedia>());

  /**
   * Property sending
   * @readonly
   *
   * @description
   * Files being sent, each by its field; one leaves when the owner removes it or discards the changes, and
   * its answer is then ignored.
   *
   * @type {WritableSignal<ReadonlyMap<SiteFile, File>>}
   */
  protected readonly sending: WritableSignal<ReadonlyMap<SiteFile, File>> = signal<
    ReadonlyMap<SiteFile, File>
  >(new Map<SiteFile, File>());

  /**
   * Property uploading
   * @readonly
   *
   * @description
   * Whether a file is being sent: the save waits for it.
   *
   * @type {Signal<boolean>}
   */
  public readonly uploading: Signal<boolean> = computed<boolean>(
    (): boolean => this.sending().size > 0,
  );

  /**
   * Property model
   * @readonly
   *
   * @description
   * Edited values.
   *
   * @type {WritableSignal<SiteSettingsDraft>}
   */
  private readonly model: WritableSignal<SiteSettingsDraft> = linkedSignal<SiteSettingsDraft>(
    (): SiteSettingsDraft => structuredClone(this.values()),
  );

  /**
   * Property siteForm
   * @readonly
   *
   * @description
   * Signal form of the values: every text is written in both languages or in none, within its limit.
   *
   * @type {FieldTree<SiteSettingsDraft, string | number, 'writable'>}
   */
  protected readonly siteForm: FieldTree<SiteSettingsDraft, string | number, 'writable'> = form(
    this.model,
    (path): void => {
      const rules = (limit: number): BilingualTextRules => ({
        limit,
        required: false,
        serverError: (keys: readonly (string | number)[], value: string): FieldError | null =>
          this.serverError(keys, value),
      });
      applyEach(path.sections, (section): void => {
        bilingualText(section.title, rules(SITE_SETTINGS_LIMITS.title));
        bilingualText(section.menu, rules(SITE_SETTINGS_LIMITS.menu));
        bilingualText(section.intro, rules(SITE_SETTINGS_LIMITS.intro));
        bilingualText(section.link, rules(SITE_SETTINGS_LIMITS.link));
      });
      for (const key of Object.keys(SITE_COPY_LIMITS) as SiteCopyKey[])
        bilingualText(path.copy[key], rules(SITE_COPY_LIMITS[key]));
      bilingualText(path.availability, rules(SITE_SETTINGS_LIMITS.availability));
      validate(path.heroTechs, ({ value, pathKeys }): FieldError | null =>
        this.serverError(pathKeys(), value()),
      );
      for (const field of [path.socialImage, path.cv.fr, path.cv.en, path.availableUntil] as const)
        validate(field, ({ value, pathKeys }): FieldError | null =>
          this.serverError(pathKeys(), value()),
        );
      // A control of its own does not read the disabled fieldset around it.
      disabled(path.heroTechs, (): boolean => this.pending());
    },
  );

  /**
   * Property dirty
   * @readonly
   *
   * @description
   * Whether the values differ from the last stored ones.
   *
   * @type {Signal<boolean>}
   */
  public readonly dirty: Signal<boolean> = computed<boolean>((): boolean =>
    this.siteForm().dirty(),
  );

  /**
   * Property failedTabs
   * @readonly
   *
   * @description
   * Tabs that show an error, in their order.
   *
   * @type {Signal<readonly SiteTab[]>}
   */
  public readonly failedTabs: Signal<readonly SiteTab[]> = computed<readonly SiteTab[]>(
    (): readonly SiteTab[] => SITE_TABS.filter((tab: SiteTab): boolean => this.shows(tab)),
  );

  /**
   * Property frenchCvHint
   * @readonly
   *
   * @description
   * What the site does with an English CV alone: English falls back on French, and French on nothing.
   *
   * @type {Signal<string | null>}
   */
  protected readonly frenchCvHint: Signal<string | null> = computed<string | null>(
    (): string | null =>
      this.siteForm.cv.fr().value() === '' && this.siteForm.cv.en().value() !== ''
        ? $localize`:@@admin.site.cv.frenchMissing:Sans lui, la version française du site n’a pas de CV.`
        : null,
  );

  /**
   * Property arriving
   * @readonly
   *
   * @description
   * Whether the tiles still arrive: until the owner changes tab.
   *
   * @type {WritableSignal<boolean>}
   */
  protected readonly arriving: WritableSignal<boolean> = signal<boolean>(true);

  /**
   * Property social
   * @readonly
   *
   * @description
   * Card of the home page, as a shared link shows it.
   *
   * @type {Signal<SocialPreview>}
   */
  protected readonly social: Signal<SocialPreview> = computed<SocialPreview>((): SocialPreview => {
    const image: AdminMedia | null = this.file('socialImage');
    return {
      domain: SEO_PREVIEW_SITE.host,
      title: this.shown('seo.home.title'),
      description: this.shown('seo.home.description'),
      image: image ? { src: image.src, alt: '' } : null,
    };
  });
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Resets the form on new stored values, reveals the errors of a refused save, and lets the tiles arrive
   * only once.
   */
  public constructor() {
    effect((): void => {
      const values: SiteSettingsDraft = this.values();
      untracked((): void => {
        this.siteForm().reset(structuredClone(values));
        this.sentValues.set(null);
        this.sending.set(new Map<SiteFile, File>());
      });
    });
    effect((): void => {
      if (this.serverErrors().length > 0) untracked((): void => this.revealErrors());
    });
    let opened: SiteTab | null = null;
    effect((): void => {
      const tab: SiteTab = this.tab();
      if (opened !== null && opened !== tab) untracked((): void => this.arriving.set(false));
      opened = tab;
    });
    inject<DestroyRef>(DestroyRef).onDestroy((): void =>
      this.sending.set(new Map<SiteFile, File>()),
    );
  }
  // #endregion

  // #region Methods
  /**
   * Method submit
   * @method submit
   *
   * @description
   * Emits the values when valid; otherwise shows every error and opens the first one. Waits for a running
   * upload, which the values do not hold yet.
   *
   * @returns {void}
   */
  public submit(): void {
    if (this.pending() || this.uploading()) return;
    if (this.siteForm().invalid()) {
      this.revealErrors();
      return;
    }
    const values: SiteSettingsDraft = structuredClone(this.model());
    this.sentValues.set(values);
    this.submitted.emit(structuredClone(values));
  }

  /**
   * Method onSubmit
   * @method onSubmit
   *
   * @description
   * Native form submission.
   *
   * @param {Event} event - Submit event.
   *
   * @returns {void}
   */
  protected onSubmit(event: Event): void {
    event.preventDefault();
    this.submit();
  }

  /**
   * Method keepInView
   * @method keepInView
   *
   * @description
   * Brings what Tab has just reached clear of the header and of the save bar. The browser only shows the line of
   * the caret of a text area, and the message of the field just left pushes the next one down. On the release of
   * the key, once that message is there; a click never moves the page. The panel itself, taller than the window,
   * and the save bar stay as they are.
   *
   * @param {Event} event - Release of Tab.
   *
   * @returns {void}
   */
  protected keepInView({ target }: Event): void {
    if (!(target instanceof HTMLElement)) return;
    if (target.parentElement?.closest('[role="tabpanel"]'))
      target.scrollIntoView({ block: 'nearest' });
  }

  /**
   * Method discard
   * @method discard
   *
   * @description
   * Restores the stored values of the four tabs after confirmation; the save bar then leaves and hands its
   * focus to the form.
   *
   * @returns {Promise<void>} Completion.
   */
  protected async discard(): Promise<void> {
    if (this.pending() || !this.dirty()) return;
    const accepted: boolean = await this.confirmations.confirm({
      title: $localize`:@@admin.site.confirm.discard.title:Abandonner les modifications\u00a0?`,
      description: $localize`:@@admin.site.confirm.changesLost:Les modifications des quatre onglets seront perdues.`,
      confirmLabel: $localize`:@@admin.site.confirm.discard.confirm:Abandonner`,
      cancelLabel: $localize`:@@admin.site.confirm.keepEditing:Continuer la modification`,
      tone: 'danger',
    });
    if (!accepted || this.pending()) return;
    this.sending.set(new Map<SiteFile, File>());
    this.siteForm().reset(structuredClone(this.values()));
  }

  /**
   * Method send
   * @method send
   *
   * @description
   * Sends a chosen file, then puts it in its field; a refused file or a failed upload is toasted and the
   * current one is kept. The answer is dropped, failure included, when the file was removed, the changes
   * discarded, or the page reloaded or left meanwhile.
   *
   * @param {SiteFile} field - Its field.
   * @param {File} file - Chosen file.
   *
   * @returns {Promise<void>} Completion after the upload.
   */
  protected async send(field: SiteFile, file: File): Promise<void> {
    const upload: SiteFileUpload | null = this.upload();
    if (!upload || this.pending() || this.sending().has(field)) return;
    const image: boolean = field === 'socialImage';
    const refusal: string | null = image ? imageFileError(file) : documentFileError(file);
    if (refusal) {
      this.toasts.error(refusal);
      return;
    }
    const current = (): boolean => this.sending().get(field) === file;
    this.track(field, file);
    try {
      const media: AdminMedia = await upload(file);
      if (!current()) return;
      this.uploaded.update(
        (files: ReadonlyMap<string, AdminMedia>): ReadonlyMap<string, AdminMedia> =>
          new Map<string, AdminMedia>([...files, [media.id, media]]),
      );
      this.setFile(field, media.id);
    } catch (error) {
      if (!current()) return;
      if (image)
        this.toasts.error(
          $localize`:@@admin.project.form.coverUploadFailed:L’image n’a pas été envoyée.`,
          { description: mediaUploadError(error) },
        );
      else
        this.toasts.error($localize`:@@admin.document.failed:Le PDF n’a pas été envoyé.`, {
          description: documentUploadError(error),
        });
    } finally {
      if (current()) this.track(field, null);
    }
  }

  /**
   * Method remove
   * @method remove
   *
   * @description
   * Empties a file, whatever its running upload answers.
   *
   * @param {SiteFile} field - Its field.
   *
   * @returns {void}
   */
  protected remove(field: SiteFile): void {
    this.track(field, null);
    this.setFile(field, '');
  }

  /**
   * Method file
   * @method file
   *
   * @description
   * File that a field holds, just sent or stored.
   *
   * @param {SiteFile} field - Field.
   *
   * @returns {AdminMedia | null} File, `null` when empty or unknown to the page.
   */
  protected file(field: SiteFile): AdminMedia | null {
    const id: string = this.fileState(field).value();
    if (id === '') return null;
    return (
      this.uploaded().get(id) ??
      this.media().find((media: AdminMedia): boolean => media.id === id) ??
      null
    );
  }

  /**
   * Method error
   * @method error
   *
   * @description
   * Visible error of a field: once the owner has left it, or once the form shows every error.
   *
   * @param {Pick<FieldState<unknown, string | number>, 'touched' | 'errors'>} state - State of the field.
   *
   * @returns {string | null} Message, or `null`.
   */
  protected error(
    state: Pick<FieldState<unknown, string | number>, 'touched' | 'errors'>,
  ): string | null {
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  /**
   * Method copyId
   * @method copyId
   *
   * @description
   * Stem of the ids of a replaceable text.
   *
   * @param {SiteCopyKey} key - Text.
   *
   * @returns {string} Id.
   */
  protected copyId(key: SiteCopyKey): string {
    return `edit-site-${key.replaceAll('.', '-')}`;
  }

  /**
   * Method revealErrors
   * @method revealErrors
   *
   * @description
   * Shows every error, opens the first tab that holds one unless the current one does, opens the rows of that
   * tab that hold one, and gives the focus to the first field.
   *
   * @returns {void}
   */
  private revealErrors(): void {
    this.siteForm().markAsTouched();
    const failed: readonly SiteTab[] = this.failedTabs();
    const first: SiteTab | undefined = failed[0];
    if (first === undefined) return;
    if (!failed.includes(this.tab())) this.tab.set(first);
    this.sectionRows()?.reveal();
    this.pageRows()?.reveal();
    focusFirstError(this.host, this.injector);
  }

  /**
   * Method shows
   * @method shows
   *
   * @description
   * Whether a tab shows an error.
   *
   * @param {SiteTab} tab - Tab.
   *
   * @returns {boolean} Whether it does.
   */
  private shows(tab: SiteTab): boolean {
    const copy = (keys: readonly { readonly key: SiteCopyKey }[]): boolean =>
      keys.some(({ key }: { readonly key: SiteCopyKey }): boolean =>
        showsTextError(this.siteForm.copy[key]),
      );
    if (tab === 'home')
      return (
        copy(SITE_COPY_FIELDS.hero) ||
        this.error(this.siteForm.heroTechs()) !== null ||
        (this.sectionRows()?.failed() ?? false)
      );
    if (tab === 'texts') return copy(SITE_COPY_FIELDS.contact) || copy(SITE_COPY_FIELDS.pages);
    if (tab === 'seo')
      return (
        this.error(this.siteForm.socialImage()) !== null || (this.pageRows()?.failed() ?? false)
      );
    return (
      showsTextError(this.siteForm.availability) ||
      [this.siteForm.cv.fr(), this.siteForm.cv.en(), this.siteForm.availableUntil()].some(
        (state: FieldState<string, string | number>): boolean => this.error(state) !== null,
      )
    );
  }

  /**
   * Method shown
   * @method shown
   *
   * @description
   * Text that the site serves in the language of the administration.
   *
   * @param {SiteCopyKey} key - Text.
   *
   * @returns {string} The one of the owner, else the one of the site.
   */
  private shown(key: SiteCopyKey): string {
    const texts: FieldTree<BilingualText, string | number, 'writable'> = this.siteForm.copy[key];
    return texts[this.locale]().value().trim() || SITE_COPY_DEFAULTS[key][this.locale];
  }

  /**
   * Method fileState
   * @method fileState
   *
   * @description
   * State of the field of a file.
   *
   * @param {SiteFile} field - Field.
   *
   * @returns {FieldState<string, string | number>} State.
   */
  private fileState(field: SiteFile): FieldState<string, string | number> {
    if (field === 'socialImage') return this.siteForm.socialImage();
    return field === 'cv.fr' ? this.siteForm.cv.fr() : this.siteForm.cv.en();
  }

  /**
   * Method setFile
   * @method setFile
   *
   * @description
   * Changes the file of a field.
   *
   * @param {SiteFile} field - Field.
   * @param {string} id - Media, empty for none.
   *
   * @returns {void}
   */
  private setFile(field: SiteFile, id: string): void {
    const state: FieldState<string, string | number> = this.fileState(field);
    state.value.set(id);
    state.markAsDirty();
  }

  /**
   * Method track
   * @method track
   *
   * @description
   * Notes the file being sent for a field, or that none is.
   *
   * @param {SiteFile} field - Field.
   * @param {File | null} file - File.
   *
   * @returns {void}
   */
  private track(field: SiteFile, file: File | null): void {
    this.sending.update((files: ReadonlyMap<SiteFile, File>): ReadonlyMap<SiteFile, File> => {
      const next: Map<SiteFile, File> = new Map<SiteFile, File>(files);
      if (file) next.set(field, file);
      else next.delete(field);
      return next;
    });
  }

  /**
   * Method serverError
   * @method serverError
   *
   * @description
   * Error of the service on a field, for as long as it holds the value sent.
   *
   * @param {readonly (string | number)[]} keys - Keys of the field.
   * @param {unknown} value - Its value.
   *
   * @returns {FieldError | null} Error, or none.
   */
  private serverError(keys: readonly (string | number)[], value: unknown): FieldError | null {
    return sentFieldError(keys, value, this.sentValues(), this.serverErrors());
  }
  // #endregion
}

import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  LOCALE_ID,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
  type InputSignal,
  type TemplateRef,
  type InputSignalWithTransform,
  type WritableSignal,
  type OutputEmitterRef,
  type Signal,
} from '@angular/core';
import {
  FormField,
  applyEach,
  disabled,
  form,
  required,
  validate,
  type FieldTree,
  type FieldState,
  type ValidationError,
} from '@angular/forms/signals';
import { NgIcon } from '@ng-icons/core';
import { lucideCircleAlert, lucideTriangleAlert, lucideX } from '@ng-icons/lucide';
import {
  type PublicationTaxonomyDraft,
  type AdminMedia,
  type ArticleDocumentDraft,
  type PageSeo,
  type ProjectPageSeoSource,
  PROJECT_ARTICLE_CATEGORY,
  SITE_ORIGIN,
  figuresMissingAlt,
  isArticleEmpty,
  publicationCategoryKey,
  projectPageSeo,
} from '@vfortin/content-web-data-access/admin';
import {
  AlertDirective,
  AlertTitleDirective,
  ButtonDirective,
  CheckboxComponent,
  ComboboxComponent,
  ComboboxItemTemplateDirective,
  ConfirmDialogService,
  FieldComponent,
  FieldErrorDirective,
  FieldSetDirective,
  firstError,
  focusError,
  InputDirective,
  localeFieldStates,
  LocaleSwitchComponent,
  localizedFieldName,
  PeriodPickerComponent,
  refusedSave,
  SaveBarComponent,
  SelectComponent,
  SelectOptionComponent,
  SETTINGS_SECTION,
  TagsInputComponent,
  TileDirective,
  ToastService,
  type ComboboxEntry,
  type ContentLocale,
  type LocaleFieldReading,
  type LocaleFieldState,
  type PeriodBound,
} from '@vfortin/ui';
import { TechIconComponent } from '@vfortin/content-web-ui';
import { EMPTY_PROJECT_DRAFT } from '@internal/content-web-feature-admin/lib/constants/empty-project-draft.constants';
import { INCOMPLETE_ERROR } from '@internal/content-web-feature-admin/lib/constants/incomplete-error.constants';
import { PROJECT_EDITOR_TILE } from '@internal/content-web-feature-admin/lib/constants/project-editor-layout.constants';
import { PROJECT_FORM_MESSAGES } from '@internal/content-web-feature-admin/lib/constants/project-form-messages.constants';
import { PROJECT_SEO_LIMITS } from '@internal/content-web-feature-admin/lib/constants/project-seo-limits.constants';
import { PROJECT_PERIOD_LIMITS } from '@internal/content-web-feature-admin/lib/constants/project-period-limits.constants';
import { PROJECT_SHORT_FIELDS } from '@internal/content-web-feature-admin/lib/constants/project-short-fields.constants';
import { PROJECT_TEXT_SECTIONS } from '@internal/content-web-feature-admin/lib/constants/project-text-sections.constants';
import { SEO_PREVIEW_SITE } from '@internal/content-web-feature-admin/lib/constants/seo-preview-site.constants';
import type { ProjectShortFieldKey } from '@internal/content-web-feature-admin/lib/models/project-short-field/project-short-field-key.type';
import type { ProjectTextSection } from '@internal/content-web-feature-admin/lib/models/project-text-section/project-text-section.interface';
import type { SectionLink } from '@internal/content-web-feature-admin/lib/models/section-link/section-link.interface';
import type { SeoGeneratedTag } from '@internal/content-web-feature-admin/lib/models/seo-generated-tag/seo-generated-tag.interface';
import type { SeoPreview } from '@internal/content-web-feature-admin/lib/models/seo-preview/seo-preview.interface';
import type { SocialPreview } from '@internal/content-web-feature-admin/lib/models/social-preview/social-preview.interface';
import { ArticleEditorComponent } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/article-editor.component';
import type { ArticleImageUpload } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/article-image-upload.type';
import { SeoGeneratedTagsComponent } from '@internal/content-web-feature-admin/lib/ui/components/seo-generated-tags/seo-generated-tags.component';
import { SocialPreviewComponent } from '@internal/content-web-feature-admin/lib/ui/components/social-preview/social-preview.component';
import { ImageSlotComponent } from '@internal/content-web-feature-admin/lib/ui/components/image-slot/image-slot.component';
import type { ProjectCoverImageFormValues } from '@internal/content-web-feature-admin/lib/ui/forms/project-form/models/project-cover-image-form-values.interface';
import type { ProjectFormValues } from '@internal/content-web-feature-admin/lib/ui/forms/project-form/models/project-form-values.model';
import { exceedsArticleLimits } from '@internal/content-web-feature-admin/lib/utils/article-limits/article-limits.utils';
import { imageFileError } from '@internal/content-web-feature-admin/lib/utils/image-file/image-file.utils';
import { incompleteFields } from '@internal/content-web-feature-admin/lib/utils/incomplete-fields/incomplete-fields.utils';
import { projectSeoSource } from '@internal/content-web-feature-admin/lib/utils/project-seo-source/project-seo-source.utils';
import { seoGeneratedTags } from '@internal/content-web-feature-admin/lib/utils/seo-generated-tags/seo-generated-tags.utils';
import {
  keywordsError,
  mergeKeywords,
} from '@internal/content-web-feature-admin/lib/utils/seo-keywords/seo-keywords.utils';
import { seoPreview } from '@internal/content-web-feature-admin/lib/utils/seo-preview/seo-preview.utils';
import { serverPath } from '@internal/content-web-feature-admin/lib/utils/server-path/server-path.utils';
import { socialPreview } from '@internal/content-web-feature-admin/lib/utils/social-preview/social-preview.utils';
import { editedTagKey } from '@internal/content-web-feature-admin/lib/utils/article-tags/article-tags.utils';

/** Browser mirror of the publication taxonomy contract (D10). */
const ARTICLE_TAG_LIMIT: number = 24;

/**
 * Type LocalizedField
 *
 * @description
 * Bilingual fields of the form by path, each showing one language at a time: the short fields, the
 * article, the search texts and keywords, and the alternative texts of the cover and its phone
 * capture.
 */
type LocalizedField =
  | ProjectShortFieldKey
  | 'article'
  | 'seo.title'
  | 'seo.description'
  | 'seo.keywords'
  | 'cover.alt'
  | 'cover.phone.alt';

/**
 * Type CoverImage
 *
 * @description
 * Pictures of the cover block: the cover itself and the phone capture shown in front of it.
 */
type CoverImage = 'cover' | 'phone';

/**
 * Constant LOCALIZED_FIELDS
 *
 * @description
 * Every bilingual field, in form order, for the error reveal after a refused submission.
 *
 * @type {readonly LocalizedField[]}
 */
const LOCALIZED_FIELDS: readonly LocalizedField[] = [
  ...PROJECT_SHORT_FIELDS.map((field): ProjectShortFieldKey => field.key),
  'article',
  'seo.title',
  'seo.description',
  'seo.keywords',
  'cover.alt',
  'cover.phone.alt',
];

/**
 * Component ProjectFormComponent
 * @class ProjectFormComponent
 *
 * @description
 * Bilingual project editor: the presentation and information sections, the category and the tags, the
 * case-study article edited in the WYSIWYG editor (D40), and the search texts and keywords with their
 * counters, search result and link card previews and the list of the tags the public page will emit
 * (D42). `sections` lists them for the in-page links of the page header; a `ui-save-bar` closes
 * the form. Each bilingual field shows one language at a time, switched by the language toggle at the
 * end of its label row, which marks a language still to complete or in error (the owner's choice over
 * page-level language tabs); the row of the article title holds the one of the editor, where both
 * documents stay alive and one shows, and the previews follow their own toggle. The settings shared by
 * both languages (cover and its phone capture, period, site, home-page feature) are the `settings`
 * template, which the page renders in its properties panel: they stay fields of this Signal Form, so
 * the save bar and Ctrl/Cmd+S submit them. The period (D46), French short fields and the French
 * article are required and, for a published project (`complete`), a figure needs its alternative text
 * and both languages must stay complete as the API requires; a draft may be saved without them. Valid
 * values leave through `submitted`, the page saves them.
 */
@Component({
  selector: 'content-project-form',
  imports: [
    AlertDirective,
    AlertTitleDirective,
    ArticleEditorComponent,
    ButtonDirective,
    CheckboxComponent,
    ComboboxComponent,
    ComboboxItemTemplateDirective,
    FieldComponent,
    FieldErrorDirective,
    FieldSetDirective,
    FormField,
    InputDirective,
    LocaleSwitchComponent,
    NgIcon,
    PeriodPickerComponent,
    ImageSlotComponent,
    SaveBarComponent,
    SelectComponent,
    SelectOptionComponent,
    SeoGeneratedTagsComponent,
    SocialPreviewComponent,
    TagsInputComponent,
    TechIconComponent,
    TileDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './project-form.component.html',
})
export class ProjectFormComponent {
  private readonly host: ElementRef<HTMLElement> = inject<ElementRef<HTMLElement>>(ElementRef);
  /** Classes of the tiles of the form and of its shared settings. */
  protected readonly tile: typeof PROJECT_EDITOR_TILE = PROJECT_EDITOR_TILE;

  /**
   * Property noticeTile
   * @readonly
   *
   * @description
   * Classes of the notice above the sections, which every form of the administration shares.
   *
   * @type {typeof SETTINGS_SECTION}
   */
  protected readonly noticeTile: typeof SETTINGS_SECTION = SETTINGS_SECTION;
  protected readonly editingTag: WritableSignal<number | null> = signal<number | null>(null);
  private readonly taxonomyLocale: ContentLocale = inject<string>(LOCALE_ID).startsWith('en')
    ? 'en'
    : 'fr';
  public readonly categoryChoices: InputSignal<readonly PublicationTaxonomyDraft['category'][]> =
    input<readonly PublicationTaxonomyDraft['category'][]>([]);
  public readonly tagChoices: InputSignal<readonly PublicationTaxonomyDraft['category'][]> = input<
    readonly PublicationTaxonomyDraft['category'][]
  >([]);
  public readonly taxonomyRequested: OutputEmitterRef<void> = output<void>();
  protected readonly taxonomyValues: Signal<PublicationTaxonomyDraft> = computed(
    () => this.model().taxonomy,
  );
  protected readonly availableTags: Signal<readonly PublicationTaxonomyDraft['category'][]> =
    computed(() => {
      const chosen: Set<string> = new Set(this.tagKeys());
      return this.tagChoices().filter((tag) => !chosen.has(tag.key));
    });
  /** The tags still to choose as combobox entries, searched by key and both labels. */
  protected readonly tagEntries: Signal<readonly ComboboxEntry<string>[]> = computed(() =>
    this.availableTags().map((tag): ComboboxEntry<string> => ({
      value: tag.key,
      label: this.taxonomyLabel(tag),
      keywords: [tag.key, tag.label.fr, tag.label.en],
    })),
  );
  // #region Properties
  /**
   * Property values
   * @readonly
   *
   * @description
   * Saved values the form starts from; every new value resets the form, its dirty and touched state.
   *
   * @type {InputSignal<ProjectFormValues>}
   */
  public readonly values: InputSignal<ProjectFormValues> = input.required<ProjectFormValues>();

  /**
   * Property creating
   * @readonly
   *
   * @description
   * Whether the form edits a project that does not exist yet: its save bar stays, even without a
   * change.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly creating: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property pending
   * @readonly
   *
   * @description
   * Whether a write is running: the fieldsets and the editors are disabled and submissions ignored,
   * so the answer can replace the values without losing a keystroke.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly pending: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    {
      transform: booleanAttribute,
    },
  );

  /**
   * Property complete
   * @readonly
   *
   * @description
   * Whether the project is published: the API then refuses a save that leaves a language incomplete
   * (`content.project-incomplete`), so the form flags those fields before sending.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly complete: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property upload
   * @readonly
   *
   * @description
   * Image upload supplied by the page, used by the article editors, the cover and its phone capture.
   *
   * @type {InputSignal<ArticleImageUpload | null>}
   */
  public readonly upload: InputSignal<ArticleImageUpload | null> = input<ArticleImageUpload | null>(
    null,
  );

  /**
   * Property media
   * @readonly
   *
   * @description
   * Media known to the page (referenced by the project or uploaded since), by id, to display the cover
   * and its phone capture.
   *
   * @type {InputSignal<ReadonlyMap<string, AdminMedia>>}
   */
  public readonly media: InputSignal<ReadonlyMap<string, AdminMedia>> = input<
    ReadonlyMap<string, AdminMedia>
  >(new Map<string, AdminMedia>());

  /**
   * Property slug
   * @readonly
   *
   * @description
   * Public slug of the project, for the URL of the search result preview.
   *
   * @type {InputSignal<string>}
   */
  public readonly slug: InputSignal<string> = input<string>('');

  /**
   * Property serverErrors
   *
   * @description
   * Field violations from the last submitted revision; edited fields stop displaying stale violations.
   */
  public readonly serverErrors: InputSignal<
    readonly { readonly field: string; readonly message: string }[]
  > = input<readonly { readonly field: string; readonly message: string }[]>([]);

  /**
   * Property sentValues
   *
   * @description
   * Immutable snapshot of the last emitted revision, used to retire field errors after user edits.
   */
  private readonly sentValues: WritableSignal<ProjectFormValues | null> =
    signal<ProjectFormValues | null>(null);

  /**
   * Property submitted
   * @readonly
   *
   * @description
   * Emits the form values when a submission passes validation.
   *
   * @type {OutputEmitterRef<ProjectFormValues>}
   */
  public readonly submitted: OutputEmitterRef<ProjectFormValues> = output<ProjectFormValues>();

  /**
   * Property cancelled
   * @readonly
   *
   * @description
   * Emits when the user discards the unsaved changes; the page reloads the project.
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly cancelled: OutputEmitterRef<void> = output<void>();

  /**
   * Property settingsLeft
   * @readonly
   *
   * @description
   * Emits before the focus goes from the shared settings, open in a sheet, to an error of the form
   * behind it: the page closes the sheet.
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly settingsLeft: OutputEmitterRef<void> = output<void>();

  /**
   * Property isProject
   * @readonly
   *
   * @description
   * Whether the site shows the publication among its projects: its category decides (D58).
   *
   * @type {Signal<boolean>}
   */
  protected readonly isProject: Signal<boolean> = computed<boolean>((): boolean => {
    const category: PublicationTaxonomyDraft['category'] = this.taxonomyValues().category;
    return (
      (category.key || publicationCategoryKey(category.label.fr)) === PROJECT_ARTICLE_CATEGORY.key
    );
  });

  /**
   * Property textSections
   * @readonly
   *
   * @description
   * Sections of short fields at the top of the form.
   *
   * @type {readonly ProjectTextSection[]}
   */
  protected readonly textSections: Signal<readonly ProjectTextSection[]> = computed(() =>
    this.isProject()
      ? PROJECT_TEXT_SECTIONS
      : PROJECT_TEXT_SECTIONS.filter((section) => section.key !== 'details'),
  );

  /**
   * Property titles
   * @readonly
   *
   * @description
   * Headings of the sections after the short fields, shared with their entries in `sections`.
   */
  protected readonly titles: {
    readonly taxonomy: string;
    readonly article: string;
    readonly seo: string;
  } = {
    taxonomy: $localize`:@@admin.article.taxonomy.title:Catégorie et tags`,
    article: $localize`:@@admin.project.form.article:Article`,
    seo: $localize`:@@admin.project.form.seoSection:Référencement`,
  } as const;

  /**
   * Property sections
   * @readonly
   *
   * @description
   * Sections of the form in page order, with the ids of their headings, for the page's section links.
   *
   * @type {Signal<readonly SectionLink[]>}
   */
  public readonly sections: Signal<readonly SectionLink[]> = computed<readonly SectionLink[]>(
    (): readonly SectionLink[] => [
      ...this.textSections().map(({ key, title }: ProjectTextSection): SectionLink => ({
        id: `edit-section-${key}`,
        title,
      })),
      { id: 'edit-section-taxonomy', title: this.titles.taxonomy },
      { id: 'edit-section-article', title: this.titles.article },
      { id: 'edit-section-seo', title: this.titles.seo },
    ],
  );

  /**
   * Property seoLimits
   * @readonly
   *
   * @description
   * Search text bounds and warning lengths of the counters, and the keyword bounds.
   */
  protected readonly seoLimits: typeof PROJECT_SEO_LIMITS = PROJECT_SEO_LIMITS;

  /**
   * Property normalizeKeyword
   * @readonly
   *
   * @description
   * Stores a typed keyword trimmed, its inner whitespace collapsed; case is kept, duplicates are
   * compared regardless of it.
   *
   * @type {(raw: string) => string}
   */
  protected readonly normalizeKeyword: (raw: string) => string = (raw: string): string =>
    raw.trim().replace(/\s+/g, ' ');

  /**
   * Property siteName
   * @readonly
   *
   * @description
   * Site name heading the search result preview.
   *
   * @type {string}
   */
  protected readonly siteName: string = SEO_PREVIEW_SITE.name;

  /**
   * Property labels
   * @readonly
   *
   * @description
   * Labels of the search fields, shared by each field, its language toggle and the
   * accessible name of its control.
   */
  protected readonly labels: {
    readonly seoTitle: string;
    readonly seoDescription: string;
    readonly keywords: string;
  } = {
    seoTitle: $localize`:@@admin.project.form.seoTitle:Titre de recherche`,
    seoDescription: $localize`:@@admin.project.form.seoDescription:Description de recherche`,
    keywords: $localize`:@@admin.project.form.keywords:Mots clés`,
  } as const;

  /**
   * Property settingsFields
   * @readonly
   *
   * @description
   * Fields of `settings` where the page renders them, `undefined` while its sheet is closed.
   *
   * @type {Signal<ElementRef<HTMLElement> | undefined>}
   */
  private readonly settingsFields: Signal<ElementRef<HTMLElement> | undefined> = viewChild<
    unknown,
    ElementRef<HTMLElement>
  >('settingsFields', { read: ElementRef });

  /**
   * Property alert
   * @readonly
   *
   * @description
   * Alert holding `summary`, which stands for an error without a field on the page.
   *
   * @type {Signal<ElementRef<HTMLElement> | undefined>}
   */
  private readonly alert: Signal<ElementRef<HTMLElement> | undefined> = viewChild<
    unknown,
    ElementRef<HTMLElement>
  >('alert', { read: ElementRef });

  /**
   * Property settings
   * @readonly
   *
   * @description
   * Fields shared by both languages (cover, phone capture, period, site, home-page feature), rendered
   * by the page in its properties panel or sheet while bound to this form.
   *
   * @type {Signal<TemplateRef<unknown>>}
   */
  public readonly settings: Signal<TemplateRef<unknown>> =
    viewChild.required<TemplateRef<unknown>>('settings');

  /**
   * Property locales
   * @readonly
   *
   * @description
   * Languages of the two article editors, French source first.
   */
  protected readonly locales: readonly ContentLocale[] = ['fr', 'en'];

  /**
   * Property shown
   * @readonly
   *
   * @description
   * Language each bilingual field shows. It survives saves, so a translator stays on the English
   * texts; a refused submission switches a field to its other language when only that one is in
   * error.
   *
   * @type {WritableSignal<Readonly<Record<LocalizedField, ContentLocale>>>}
   */
  protected readonly shown: WritableSignal<Readonly<Record<LocalizedField, ContentLocale>>> =
    signal<Readonly<Record<LocalizedField, ContentLocale>>>({
      title: 'fr',
      summary: 'fr',
      lead: 'fr',
      client: 'fr',
      role: 'fr',
      place: 'fr',
      article: 'fr',
      'seo.title': 'fr',
      'seo.description': 'fr',
      'seo.keywords': 'fr',
      'cover.alt': 'fr',
      'cover.phone.alt': 'fr',
    });

  /**
   * Property previewLocale
   * @readonly
   *
   * @description
   * Language of the search result and link card previews and of the generated tags, French first.
   *
   * @type {WritableSignal<ContentLocale>}
   */
  protected readonly previewLocale: WritableSignal<ContentLocale> = signal<ContentLocale>('fr');

  /**
   * Property uploading
   * @readonly
   *
   * @description
   * Whether the cover and its phone capture are being uploaded.
   *
   * @type {WritableSignal<Readonly<Record<CoverImage, boolean>>>}
   */
  protected readonly uploading: WritableSignal<Readonly<Record<CoverImage, boolean>>> = signal<
    Readonly<Record<CoverImage, boolean>>
  >({ cover: false, phone: false });

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icons of the errors, the tags and the search text counters.
   */
  protected readonly icons: {
    readonly alert: typeof lucideCircleAlert;
    readonly removeTag: typeof lucideX;
    readonly warning: typeof lucideTriangleAlert;
  } = {
    alert: lucideCircleAlert,
    removeTag: lucideX,
    warning: lucideTriangleAlert,
  } as const;

  /**
   * Property confirmations
   * @readonly
   *
   * @description
   * Asks before replacing a written English article with the French one.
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
   * Reports a refused or failed upload of the cover or its phone capture.
   *
   * @type {ToastService}
   */
  private readonly toasts: ToastService = inject<ToastService>(ToastService);

  /**
   * Property origin
   * @readonly
   *
   * @description
   * Public site origin the generated tags are built from, as on the public pages (D42).
   *
   * @type {string}
   */
  private readonly origin: string = inject<string>(SITE_ORIGIN);

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Injector of the render hooks that move the focus: in the tags, and to the first error.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);

  /**
   * Property model
   * @readonly
   *
   * @description
   * Form model, blank until the first `values` arrive.
   *
   * @type {WritableSignal<ProjectFormValues>}
   */
  private readonly model: WritableSignal<ProjectFormValues> = signal<ProjectFormValues>(
    structuredClone(EMPTY_PROJECT_DRAFT),
  );

  /**
   * Property missing
   * @readonly
   *
   * @description
   * Paths of the localized fields still to complete in each language, following the edits.
   *
   * @type {Signal<Readonly<Record<ContentLocale, ReadonlySet<string>>>>}
   */
  private readonly missing: Signal<Readonly<Record<ContentLocale, ReadonlySet<string>>>> = computed<
    Readonly<Record<ContentLocale, ReadonlySet<string>>>
  >((): Readonly<Record<ContentLocale, ReadonlySet<string>>> => ({
    fr: new Set<string>(incompleteFields(this.model(), 'fr')),
    en: new Set<string>(incompleteFields(this.model(), 'en')),
  }));

  /**
   * Property gaps
   * @readonly
   *
   * @description
   * Paths the API would report as incomplete for a published project, empty for a draft.
   *
   * @type {Signal<ReadonlySet<string>>}
   */
  private readonly gaps: Signal<ReadonlySet<string>> = computed<ReadonlySet<string>>(
    (): ReadonlySet<string> =>
      this.complete()
        ? new Set<string>([...this.missing().fr, ...this.missing().en])
        : new Set<string>(),
  );

  /**
   * Property projectForm
   * @readonly
   *
   * @description
   * Signal Form with contract text, document and image-text bounds, HTTPS and technology rules, the
   * completeness of a published project and server errors attached to their corresponding fields.
   *
   * @type {FieldTree<ProjectFormValues>}
   */
  protected readonly projectForm: FieldTree<ProjectFormValues, string | number, 'writable'> = form(
    this.model,
    (path): void => {
      for (const field of PROJECT_SHORT_FIELDS) {
        required(path[field.key].fr, { message: PROJECT_FORM_MESSAGES.frenchRequired });
        for (const locale of ['fr', 'en'] as const) {
          validate(
            path[field.key][locale],
            ({ value }): { kind: string; message: string } | null => {
              if (value().trim().length > 4000)
                return { kind: 'maxLength', message: PROJECT_FORM_MESSAGES.maxChars(4000) };
              if (locale === 'fr' && value().trim() === '')
                return { kind: 'required', message: PROJECT_FORM_MESSAGES.frenchRequired };
              if (this.gaps().has(`${field.key}.${locale}`)) return INCOMPLETE_ERROR;
              return this.serverError(`${field.key}.${locale}`, value());
            },
          );
        }
      }
      for (const locale of ['fr', 'en'] as const) {
        disabled(path.article[locale], (): boolean => this.pending());
        validate(path.article[locale], ({ value }): { kind: string; message: string } | null => {
          const document: ArticleDocumentDraft = value();
          if (locale === 'fr' && isArticleEmpty(document))
            return {
              kind: 'required',
              message: $localize`:@@admin.project.form.frenchArticleRequired:L’article français est obligatoire.`,
            };
          if (exceedsArticleLimits(document))
            return {
              kind: 'maxLength',
              message: $localize`:@@admin.project.form.articleTooLong:L’article dépasse 100 000 caractères, 5 000 blocs ou 40 images.`,
            };
          if (this.complete() && figuresMissingAlt(document) > 0)
            return {
              kind: 'figureAlt',
              message: $localize`:@@admin.project.form.figureAlt:Chaque image ou vidéo de l’article doit avoir un texte alternatif.`,
            };
          if (this.gaps().has(`article.${locale}`)) return INCOMPLETE_ERROR;
          return this.serverError(`article.${locale}`, document);
        });
        for (const kind of ['title', 'description'] as const) {
          validate(
            path.seo[kind][locale],
            ({ value }): { kind: string; message: string } | null => {
              if (value().trim().length > PROJECT_SEO_LIMITS[kind])
                return {
                  kind: 'maxLength',
                  message: PROJECT_FORM_MESSAGES.maxChars(PROJECT_SEO_LIMITS[kind]),
                };
              return this.serverError(`seo.${kind}.${locale}`, value());
            },
          );
        }
        validate(
          path.seo.keywords[locale],
          ({ value }): { kind: string; message: string } | null =>
            keywordsError(value()) ?? this.serverError(`seo.keywords.${locale}`, value()),
        );
        for (const [field, alt] of [
          ['cover.alt', path.cover.alt],
          ['cover.phone.alt', path.cover.phone.alt],
        ] as const) {
          validate(alt[locale], ({ value }): { kind: string; message: string } | null => {
            if (value().trim().length > 300)
              return { kind: 'maxLength', message: PROJECT_FORM_MESSAGES.maxChars(300) };
            if (this.gaps().has(`${field}.${locale}`)) return INCOMPLETE_ERROR;
            return this.serverError(`${field}.${locale}`, value());
          });
        }
      }
      for (const locale of ['fr', 'en'] as const) {
        validate(
          path.taxonomy.category.label[locale],
          ({ value }): { kind: string; message: string } | null => {
            const label: string = value().trim();
            if (label.length > 80)
              return { kind: 'maxLength', message: PROJECT_FORM_MESSAGES.maxChars(80) };
            if (
              !label &&
              (this.complete() ||
                (locale === 'fr' && this.model().taxonomy.category.label.en.trim() !== ''))
            )
              return {
                kind: 'required',
                message: $localize`:@@admin.article.taxonomy.categoryRequired:Complétez la catégorie dans cette langue.`,
              };
            return this.serverError(`taxonomy.category.label.${locale}`, value());
          },
        );
      }
      applyEach(path.taxonomy.tags, (tag): void => {
        for (const locale of ['fr', 'en'] as const) {
          validate(
            tag.label[locale],
            ({ value, pathKeys }): { kind: string; message: string } | null => {
              const label: string = value().trim();
              if (label.length > 80)
                return { kind: 'maxLength', message: PROJECT_FORM_MESSAGES.maxChars(80) };
              if ((locale === 'fr' || this.complete()) && !label)
                return {
                  kind: 'required',
                  message: $localize`:@@admin.article.taxonomy.tagRequired:Complétez le tag dans cette langue.`,
                };
              return this.serverError(pathKeys().join('.'), value());
            },
          );
        }
      });
      validate(path.taxonomy.tags, ({ value }): { kind: string; message: string } | null => {
        const tags: PublicationTaxonomyDraft['tags'] = value();
        const keys: string[] = tags.map(editedTagKey);
        if (
          tags.length > ARTICLE_TAG_LIMIT ||
          keys.some((key) => !key) ||
          new Set(keys).size !== keys.length
        )
          return {
            kind: 'tags',
            message: $localize`:@@admin.article.taxonomy.tagsInvalid:Choisissez jusqu’à ${ARTICLE_TAG_LIMIT}:max: tags distincts avec un libellé français.`,
          };
        return this.serverError('taxonomy.tags', value());
      });
      validate(path.cover.media, ({ value }): { kind: string; message: string } | null =>
        this.serverError('cover.media', value()),
      );
      validate(path.cover.phone.media, ({ value }): { kind: string; message: string } | null =>
        this.serverError('cover.phone.media', value()),
      );
      required(path.period, {
        message: $localize`:@@admin.project.form.periodRequired:Choisissez le début, puis la fin ou «\u00a0En cours\u00a0».`,
      });
      // The picker keeps the end after the start; the API's start and end errors land here.
      validate(path.period, ({ value }): { kind: string; message: string } | null =>
        this.serverError('period', value()),
      );
      validate(path.siteUrl, ({ value }): { kind: string; message: string } | null => {
        if (value().trim()) {
          try {
            if (new URL(value().trim()).protocol !== 'https:')
              return { kind: 'https', message: PROJECT_FORM_MESSAGES.httpsRequired };
          } catch {
            return { kind: 'https', message: PROJECT_FORM_MESSAGES.httpsRequired };
          }
        }
        return this.serverError('siteUrl', value());
      });
    },
  );

  /**
   * Property dirty
   * @readonly
   *
   * @description
   * Whether the values differ from the last `values` received; read by the page for the publication
   * button and the Ctrl/Cmd+S shortcut.
   *
   * @type {Signal<boolean>}
   */
  public readonly dirty: Signal<boolean> = computed<boolean>((): boolean =>
    this.projectForm().dirty(),
  );

  /**
   * Property coverMedia
   * @readonly
   *
   * @description
   * Media of the cover, empty without cover.
   *
   * @type {Signal<string>}
   */
  protected readonly coverMedia: Signal<string> = computed<string>((): string =>
    this.projectForm.cover.media().value(),
  );

  /**
   * Property phoneMedia
   * @readonly
   *
   * @description
   * Media of the phone capture, empty without one.
   *
   * @type {Signal<string>}
   */
  protected readonly phoneMedia: Signal<string> = computed<string>((): string =>
    this.projectForm.cover.phone.media().value(),
  );

  /**
   * Property tagLimit
   * @readonly
   *
   * @description
   * Largest number of tags, from the contract copy.
   *
   * @type {number}
   */
  protected readonly tagLimit: number = ARTICLE_TAG_LIMIT;

  /**
   * Property periodMin
   * @readonly
   *
   * @description
   * Earliest month of the period picker, the contract's first year.
   *
   * @type {PeriodBound}
   */
  protected readonly periodMin: PeriodBound = { year: PROJECT_PERIOD_LIMITS.yearMin, month: 1 };

  /**
   * Property periodMax
   * @readonly
   *
   * @description
   * Latest month of the period picker: December five years ahead, within the contract.
   *
   * @type {PeriodBound}
   */
  protected readonly periodMax: PeriodBound = {
    year: Math.min(new Date().getFullYear() + 5, PROJECT_PERIOD_LIMITS.yearMax),
    month: 12,
  };

  /**
   * Property refused
   * @readonly
   *
   * @description
   * Whether a save met errors that are not all corrected yet.
   *
   * @type {WritableSignal<boolean>}
   */
  private readonly refused: WritableSignal<boolean> = refusedSave((): boolean =>
    this.projectForm().invalid(),
  );

  /**
   * Property summary
   * @readonly
   *
   * @description
   * Message above the fields once a save was refused, until the errors are corrected: missing French
   * texts first, then the completeness of a published project, then the first article error, then a
   * pointer to the properties panel when a shared setting is wrong, then a generic message.
   *
   * @type {Signal<string | null>}
   */
  protected readonly summary: Signal<string | null> = computed<string | null>((): string | null => {
    if (!this.refused()) return null;
    const frenchErrors: ValidationError.WithFieldTree[] = [
      ...PROJECT_SHORT_FIELDS.flatMap((field): ValidationError.WithFieldTree[] =>
        this.projectForm[field.key].fr().errors(),
      ),
      ...this.projectForm.article.fr().errors(),
    ];
    if (
      frenchErrors.some(
        (error: ValidationError.WithFieldTree): boolean => error.kind === 'required',
      )
    ) {
      return $localize`:@@admin.project.form.summary.frenchRequired:Les textes français marqués d’une erreur sont obligatoires.`;
    }
    if (this.gaps().size > 0) {
      return $localize`:@@admin.project.form.summary.incomplete:Un article publié doit rester complet en français et en anglais\u00a0: complétez les champs signalés ou dépubliez-le.`;
    }
    const first: string | undefined =
      frenchErrors[0]?.message ?? this.projectForm.article.en().errors()[0]?.message;
    if (first) return first;
    // The shared settings sit in the properties panel, possibly a closed sheet: name where to look.
    if (
      this.projectForm.siteUrl().invalid() ||
      this.projectForm.period().invalid() ||
      this.projectForm.cover().invalid()
    )
      return $localize`:@@admin.project.form.summary.properties:Corrigez les champs signalés dans le panneau Propriétés.`;
    return $localize`:@@admin.project.form.summary.invalid:Corrigez les champs signalés avant d’enregistrer.`;
  });

  /**
   * Property previews
   * @readonly
   *
   * @description
   * Search result of each language's public page, following the edits.
   *
   * @type {Signal<Readonly<Record<ContentLocale, SeoPreview>>>}
   */
  protected readonly previews: Signal<Readonly<Record<ContentLocale, SeoPreview>>> = computed<
    Readonly<Record<ContentLocale, SeoPreview>>
  >((): Readonly<Record<ContentLocale, SeoPreview>> => ({
    fr: seoPreview(this.model(), 'fr', this.slug()),
    en: seoPreview(this.model(), 'en', this.slug()),
  }));

  /**
   * Property seoPages
   * @readonly
   *
   * @description
   * Metadata of each language's public page resolved from the current values by the public
   * `projectPageSeo` (D42), with the source they were resolved from.
   *
   * @type {Signal<Readonly<Record<ContentLocale, { source: ProjectPageSeoSource; page: PageSeo }>>>}
   */
  private readonly seoPages: Signal<
    Readonly<
      Record<ContentLocale, { readonly source: ProjectPageSeoSource; readonly page: PageSeo }>
    >
  > = computed<
    Readonly<
      Record<ContentLocale, { readonly source: ProjectPageSeoSource; readonly page: PageSeo }>
    >
  >(() => {
    const resolve = (
      locale: ContentLocale,
    ): { readonly source: ProjectPageSeoSource; readonly page: PageSeo } => {
      const source: ProjectPageSeoSource = projectSeoSource(
        this.model(),
        locale,
        this.slug(),
        this.media(),
      );
      return {
        source,
        page: projectPageSeo(source, locale, this.origin),
      };
    };
    return { fr: resolve('fr'), en: resolve('en') };
  });

  /**
   * Property generatedTags
   * @readonly
   *
   * @description
   * « Balises générées » of each language: the head elements its public page will emit.
   *
   * @type {Signal<Readonly<Record<ContentLocale, readonly SeoGeneratedTag[]>>>}
   */
  protected readonly generatedTags: Signal<
    Readonly<Record<ContentLocale, readonly SeoGeneratedTag[]>>
  > = computed<Readonly<Record<ContentLocale, readonly SeoGeneratedTag[]>>>(() => ({
    fr: seoGeneratedTags(this.seoPages().fr.page),
    en: seoGeneratedTags(this.seoPages().en.page),
  }));

  /**
   * Property socialPreviews
   * @readonly
   *
   * @description
   * Link card of each language's public page, from its Open Graph values.
   *
   * @type {Signal<Readonly<Record<ContentLocale, SocialPreview>>>}
   */
  protected readonly socialPreviews: Signal<Readonly<Record<ContentLocale, SocialPreview>>> =
    computed<Readonly<Record<ContentLocale, SocialPreview>>>(() => {
      const { fr, en } = this.seoPages();
      return {
        fr: socialPreview(fr.page, fr.source, this.origin),
        en: socialPreview(en.page, en.source, this.origin),
      };
    });

  /** Stable tag keys used by the automatic page keywords and the copy action. */
  protected readonly tagKeys: Signal<string[]> = computed(() =>
    this.taxonomyValues().tags.map(editedTagKey).filter(Boolean),
  );

  protected readonly tagsHint: Signal<string> = computed<string>(
    (): string =>
      this.tagKeys().join(', ') ||
      $localize`:@@admin.project.form.keywordsPlaceholder:Ajoutez des mots clés`,
  );
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Resets the form to every new `values`, which clears its dirty and touched state; shows the
   * fields refused by the API in the language in error.
   */
  public constructor() {
    effect((): void => {
      const values: ProjectFormValues = this.values();
      untracked((): void => {
        this.projectForm().reset(structuredClone(values));
        this.refused.set(false);
        this.editingTag.set(null);
        this.sentValues.set(null);
      });
    });
    effect((): void => {
      if (this.serverErrors().length > 0) untracked((): void => this.revealErrors());
    });
  }
  // #endregion

  /** Adds one bilingual tag row to the article's classification. */
  protected addTag(): void {
    const index: number = this.model().taxonomy.tags.length;
    if (this.pending() || index >= ARTICLE_TAG_LIMIT) return;
    this.model.update((values) => ({
      ...values,
      taxonomy: {
        ...values.taxonomy,
        tags: [...values.taxonomy.tags, { key: '', label: { fr: '', en: '' } }],
      },
    }));
    this.projectForm().markAsDirty();
    this.toggleTagEditor(index);
  }

  protected toggleTagEditor(index: number): void {
    const closing: boolean = this.editingTag() === index;
    this.editingTag.set(closing ? null : index);
    this.focusTaxonomy(closing ? `article-tag-edit-${index}` : `article-tag-fr-${index}`);
  }

  protected chooseCategory(key: string | null): void {
    if (this.pending() || key === null) return;
    const chosen: PublicationTaxonomyDraft['category'] | undefined = this.categoryChoices().find(
      (category) => category.key === key,
    );
    const category: PublicationTaxonomyDraft['category'] = chosen
      ? structuredClone(chosen)
      : { key: '', label: { fr: '', en: '' } };
    this.model.update((values) => ({
      ...values,
      taxonomy: { ...values.taxonomy, category },
    }));
    this.projectForm().markAsDirty();
  }

  protected chooseTag(key: unknown): void {
    if (
      this.pending() ||
      typeof key !== 'string' ||
      this.taxonomyValues().tags.length >= ARTICLE_TAG_LIMIT
    )
      return;
    const tag: PublicationTaxonomyDraft['category'] | undefined = this.availableTags().find(
      (candidate) => candidate.key === key,
    );
    if (!tag) return;
    this.model.update((values) => ({
      ...values,
      taxonomy: {
        ...values.taxonomy,
        tags: [...values.taxonomy.tags, structuredClone(tag)],
      },
    }));
    this.projectForm().markAsDirty();
  }

  /** Removes the selected taxonomy row from the form. */
  protected removeTag(index: number): void {
    if (this.pending()) return;
    this.model.update((values) => ({
      ...values,
      taxonomy: {
        ...values.taxonomy,
        tags: values.taxonomy.tags.filter((_, position) => position !== index),
      },
    }));
    this.projectForm().markAsDirty();
    const editing: number | null = this.editingTag();
    if (editing !== null && editing >= index) {
      this.editingTag.set(editing === index ? null : editing - 1);
    }
    this.focusTaxonomy('article-tag-choice');
  }

  protected tagName(term: PublicationTaxonomyDraft['category']): string {
    return (
      this.taxonomyLabel(term).trim() ||
      $localize`:@@admin.article.taxonomy.untitledTag:Nouveau tag`
    );
  }

  protected editTagLabel(name: string): string {
    return $localize`:@@admin.article.taxonomy.editNamedTag:Modifier ${name}:TAG:`;
  }

  protected removeTagLabel(name: string): string {
    return $localize`:@@admin.article.taxonomy.removeNamedTag:Retirer ${name}:TAG:`;
  }

  private focusTaxonomy(id: string): void {
    afterNextRender(
      { write: (): void => this.host.nativeElement.querySelector<HTMLElement>(`#${id}`)?.focus() },
      { injector: this.injector },
    );
  }

  /** Exposes the Signal Form's taxonomy error after interaction. */
  protected taxonomyError(state: FieldState<unknown, string | number>): string | null {
    return this.visibleError(state);
  }

  protected taxonomyLabel(term: PublicationTaxonomyDraft['category']): string {
    return term.label[this.taxonomyLocale] || term.label.fr;
  }

  // #region Methods
  /**
   * Method submit
   * @method submit
   *
   * @description
   * Emits the values when no write is running and the form is valid; otherwise marks every field
   * touched so the errors show, each field in a language in error. Also called by the page's
   * Ctrl/Cmd+S shortcut.
   */
  public submit(): void {
    if (this.pending()) {
      return;
    }
    const state: FieldState<ProjectFormValues, string | number> = this.projectForm();
    if (state.invalid()) {
      this.revealErrors();
      return;
    }
    const values: ProjectFormValues = structuredClone(this.model());
    this.sentValues.set(values);
    this.submitted.emit({
      ...values,
      taxonomy: {
        ...values.taxonomy,
        tags: values.taxonomy.tags.map((tag) => ({ ...tag, key: editedTagKey(tag) })),
      },
    });
  }

  /**
   * Method discard
   *
   * @description
   * Discards the unsaved changes once confirmed in the leave guard's words, while no accepted write is
   * pending: the form returns to its last `values` at once and `cancelled` lets the page reload the
   * project. The save bar then leaves and hands its focus to the form.
   *
   * @returns {Promise<void>} Completion after the confirmation.
   */
  protected async discard(): Promise<void> {
    if (this.pending() || !this.dirty()) return;
    const accepted: boolean = await this.confirmations.confirm({
      title: $localize`:@@admin.project.form.discard.confirmTitle:Abandonner les modifications\u00a0?`,
      description: $localize`:@@admin.project.unsaved.lost:Les modifications de cet article seront perdues.`,
      confirmLabel: $localize`:@@admin.project.form.discard:Abandonner`,
      cancelLabel: $localize`:@@admin.project.unsaved.keepEditing:Continuer la modification`,
      tone: 'danger',
    });
    if (!accepted || this.pending()) return;
    this.projectForm().reset(structuredClone(this.values()));
    this.refused.set(false);
    this.editingTag.set(null);
    this.cancelled.emit();
  }

  /**
   * Method onSubmit
   * @method onSubmit
   *
   * @description
   * Handles the native submission (button or Enter) without reloading the page.
   *
   * @param {Event} event - Submit event of the form element.
   */
  protected onSubmit(event: Event): void {
    event.preventDefault();
    this.submit();
  }

  /**
   * Method copyFrench
   *
   * @description
   * Starts the English article from a copy of the French one ("Partir du français"); a written English
   * article is replaced only once confirmed.
   *
   * @returns {Promise<void>} Completion after the optional confirmation.
   */
  protected async copyFrench(): Promise<void> {
    if (this.pending()) return;
    const english: FieldState<ArticleDocumentDraft, string | number> =
      this.projectForm.article.en();
    if (
      !isArticleEmpty(english.value()) &&
      !(await this.confirmations.confirm({
        title: $localize`:@@admin.project.form.copyFrench.confirmTitle:Remplacer l’article anglais\u00a0?`,
        description: $localize`:@@admin.project.form.copyFrench.confirmDescription:Il sera remplacé par une copie de l’article français, à traduire ensuite.`,
        confirmLabel: $localize`:@@admin.project.form.replace:Remplacer`,
        tone: 'danger',
      }))
    ) {
      return;
    }
    english.value.set(structuredClone(this.projectForm.article.fr().value()));
    english.markAsDirty();
  }

  /**
   * Method mediaSrc
   *
   * @description
   * URL of a media, `null` when it is empty or unknown to the page.
   *
   * @param {string} id - Media identifier.
   *
   * @returns {string | null} The URL, or `null`.
   */
  protected mediaSrc(id: string): string | null {
    return this.media().get(id)?.src ?? null;
  }

  /**
   * Method pickImage
   *
   * @description
   * Uploads the image chosen as cover or phone capture, then puts it in its place; a refused file or
   * a failed upload is toasted and the current picture is kept. A phone capture whose cover was
   * removed meanwhile is dropped.
   *
   * @param {CoverImage} image - Picture chosen.
   * @param {File} file - Chosen file.
   *
   * @returns {Promise<void>} Completion after the upload.
   */
  protected async pickImage(image: CoverImage, file: File): Promise<void> {
    const upload: ArticleImageUpload | null = this.upload();
    if (!upload || this.pending()) return;
    const refusal: string | null = imageFileError(file);
    if (refusal) {
      this.toasts.error(refusal);
      return;
    }
    this.uploading.update((uploading) => ({ ...uploading, [image]: true }));
    try {
      const media: AdminMedia = await upload(file);
      if (image === 'phone' && this.coverMedia() === '') return;
      const field: FieldState<string, string | number> = (
        image === 'cover' ? this.projectForm.cover : this.projectForm.cover.phone
      ).media();
      field.value.set(media.id);
      field.markAsDirty();
    } catch (error) {
      this.toasts.error(
        $localize`:@@admin.project.form.coverUploadFailed:L’image n’a pas été envoyée.`,
        error instanceof Error && error.message ? { description: error.message } : {},
      );
    } finally {
      this.uploading.update((uploading) => ({ ...uploading, [image]: false }));
    }
  }

  /**
   * Method removeImage
   *
   * @description
   * Removes the phone capture and its alternative texts, or the cover with both: a project without
   * cover has no phone capture.
   *
   * @param {CoverImage} image - Picture removed.
   */
  protected removeImage(image: CoverImage): void {
    const blank = (): ProjectCoverImageFormValues => ({ media: '', alt: { fr: '', en: '' } });
    if (image === 'cover') this.projectForm.cover().value.set({ ...blank(), phone: blank() });
    else this.projectForm.cover.phone().value.set(blank());
    (image === 'cover' ? this.projectForm.cover : this.projectForm.cover.phone)().markAsDirty();
  }

  /**
   * Method fieldError
   * @method fieldError
   *
   * @description
   * First validation message of a short field in one language, once that field is touched or the
   * last submission returned field errors.
   *
   * @param {ProjectShortFieldKey} key - Short field inspected.
   * @param {ContentLocale} [locale] - Language inspected, French by default.
   *
   * @returns {string | null} The message, or `null` before touch or when valid.
   */
  protected fieldError(key: ProjectShortFieldKey, locale: ContentLocale = 'fr'): string | null {
    return this.visibleError(this.projectForm[key][locale]());
  }

  /**
   * Method simpleError
   *
   * @description
   * Exposes the first visible URL or period validation message.
   */
  protected simpleError(key: 'siteUrl' | 'period'): string | null {
    return this.visibleError(this.projectForm[key]());
  }

  /**
   * Method imageError
   *
   * @description
   * First visible message of an alternative text of the cover or its phone capture, or of its media
   * for `media`.
   *
   * @param {CoverImage} image - Picture inspected.
   * @param {ContentLocale | 'media'} key - Field inspected.
   *
   * @returns {string | null} The message, or `null`.
   */
  protected imageError(image: CoverImage, key: ContentLocale | 'media'): string | null {
    const { media, alt } =
      image === 'cover' ? this.projectForm.cover : this.projectForm.cover.phone;
    return this.visibleError(key === 'media' ? media() : alt[key]());
  }

  /**
   * Method seoError
   *
   * @description
   * First visible message of one language's search title, description or keywords.
   *
   * @param {'title' | 'description' | 'keywords'} kind - Search value inspected.
   * @param {ContentLocale} locale - Language inspected.
   *
   * @returns {string | null} The message, or `null`.
   */
  protected seoError(
    kind: 'title' | 'description' | 'keywords',
    locale: ContentLocale,
  ): string | null {
    return this.visibleError(this.projectForm.seo[kind][locale]());
  }

  /**
   * Method keywordCount
   *
   * @description
   * Number of keywords of one language, for its counter.
   *
   * @param {ContentLocale} locale - Language inspected.
   *
   * @returns {number} The number of keywords.
   */
  protected keywordCount(locale: ContentLocale): number {
    return this.projectForm.seo.keywords[locale]().value().length;
  }

  /**
   * Method useTags
   *
   * @description
   * « Reprendre les tags »: adds the article's tag keys to one language's keywords, after the
   * written ones and within the keyword limit (`mergeKeywords`).
   *
   * @param {ContentLocale} locale - Language whose keywords are completed.
   */
  protected useTags(locale: ContentLocale): void {
    if (this.pending()) return;
    const keywords: FieldState<string[], string | number> = this.projectForm.seo.keywords[locale]();
    const merged: string[] = mergeKeywords(keywords.value(), this.tagKeys());
    if (merged.length === keywords.value().length) return;
    keywords.value.set(merged);
    keywords.markAsDirty();
  }

  /**
   * Method seoLength
   *
   * @description
   * Length of one language's search title or description as the API counts it, trimmed.
   *
   * @param {'title' | 'description'} kind - Search text inspected.
   * @param {ContentLocale} locale - Language inspected.
   *
   * @returns {number} The number of characters.
   */
  protected seoLength(kind: 'title' | 'description', locale: ContentLocale): number {
    return this.projectForm.seo[kind][locale]().value().trim().length;
  }

  /**
   * Method articleError
   *
   * @description
   * Exposes the document validation and mapped server violations of one language's article.
   */
  protected articleError(locale: ContentLocale): string | null {
    return this.visibleError(this.projectForm.article[locale]());
  }

  /**
   * Method describedBy
   *
   * @description
   * Links a control to its visible error (`<id>-error`) or hint (`<id>-hint`), followed by an always
   * visible description such as a character counter (`<id>-count`).
   *
   * @param {string} id - Control id given to the field.
   * @param {string | null} error - Visible error, if any.
   * @param {boolean} [hint] - Whether the field shows a hint while valid.
   * @param {string} [extra] - Suffix of an element always describing the control.
   *
   * @returns {string | null} The `aria-describedby` value, or `null` when nothing is shown.
   */
  protected describedBy(
    id: string,
    error: string | null,
    hint: boolean = false,
    extra?: string,
  ): string | null {
    const ids: string[] = [
      ...(error ? [`${id}-error`] : hint ? [`${id}-hint`] : []),
      ...(extra ? [`${id}-${extra}`] : []),
    ];
    return ids.length > 0 ? ids.join(' ') : null;
  }

  /**
   * Method localizedName
   * @method localizedName
   *
   * @description
   * Accessible name of one language's control of a bilingual field (`localizedFieldName`).
   *
   * @param {string} label - Label of the field.
   * @param {ContentLocale} locale - Language of the control.
   *
   * @returns {string} The name.
   */
  protected localizedName(label: string, locale: ContentLocale): string {
    return localizedFieldName(label, locale);
  }

  /**
   * Method articleLabel
   * @method articleLabel
   *
   * @description
   * Accessible name of one language's article editor.
   *
   * @param {ContentLocale} locale - Language of the editor.
   *
   * @returns {string} The name.
   */
  protected articleLabel(locale: ContentLocale): string {
    return locale === 'fr'
      ? $localize`:@@admin.project.form.articleLabel.fr:Article (français)`
      : $localize`:@@admin.project.form.articleLabel.en:Article (anglais)`;
  }

  /**
   * Method visibleError
   *
   * @description
   * First message of a field once it is touched.
   *
   * @param {FieldState<unknown, string | number>} state - Field inspected.
   *
   * @returns {string | null} The message, or `null`.
   */
  private visibleError(state: FieldState<unknown, string | number>): string | null {
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  /**
   * Method show
   * @method show
   *
   * @description
   * Shows a bilingual field in a language.
   *
   * @param {LocalizedField} key - Field.
   * @param {ContentLocale} locale - Language.
   */
  protected show(key: LocalizedField, locale: ContentLocale): void {
    this.shown.update(
      (
        shown: Readonly<Record<LocalizedField, ContentLocale>>,
      ): Readonly<Record<LocalizedField, ContentLocale>> => ({ ...shown, [key]: locale }),
    );
  }

  /**
   * Method localeStates
   * @method localeStates
   *
   * @description
   * State of each language of a field for its toggle (`localeFieldStates`). What is missing follows the
   * API's completeness rule applied to the current values (`incompleteFields`): a draft's English
   * counts, and so does a figure of the article without alternative text. The search texts and the
   * keywords are optional: they only miss a translation once one language is written.
   *
   * @param {LocalizedField} key - Field.
   *
   * @returns {Readonly<Record<ContentLocale, LocaleFieldState>>} States.
   */
  protected localeStates(key: LocalizedField): Readonly<Record<ContentLocale, LocaleFieldState>> {
    const optional: boolean =
      key === 'seo.title' || key === 'seo.description' || key === 'seo.keywords';
    return localeFieldStates(
      (locale: ContentLocale): LocaleFieldReading => ({
        error: this.visibleError(this.fieldOf(key, locale)) !== null,
        empty: optional ? this.isBlank(key, locale) : this.isMissing(key, locale),
      }),
      !optional,
    );
  }

  /**
   * Method isMissing
   * @method isMissing
   *
   * @description
   * Whether one language of a required field is still to complete.
   *
   * @param {LocalizedField} key - Field.
   * @param {ContentLocale} locale - Language.
   *
   * @returns {boolean} Whether `incompleteFields` lists the field or the figures of the article.
   */
  private isMissing(key: LocalizedField, locale: ContentLocale): boolean {
    const paths: ReadonlySet<string> = this.missing()[locale];
    return paths.has(`${key}.${locale}`) || paths.has(`${key}.${locale}.figures`);
  }

  /**
   * Method isBlank
   * @method isBlank
   *
   * @description
   * Whether one language of a search text or of the keywords is empty.
   *
   * @param {LocalizedField} key - Field.
   * @param {ContentLocale} locale - Language.
   *
   * @returns {boolean} Whether nothing is written.
   */
  private isBlank(key: LocalizedField, locale: ContentLocale): boolean {
    const value: unknown = this.fieldOf(key, locale).value();
    return typeof value === 'string'
      ? value.trim() === ''
      : Array.isArray(value) && value.length === 0;
  }

  /**
   * Method fieldOf
   * @method fieldOf
   *
   * @description
   * State of one language of a bilingual field.
   *
   * @param {LocalizedField} key - Field.
   * @param {ContentLocale} locale - Language.
   *
   * @returns {FieldState<unknown, string | number>} Field state.
   */
  private fieldOf(
    key: LocalizedField,
    locale: ContentLocale,
  ): FieldState<unknown, string | number> {
    switch (key) {
      case 'article':
        return this.projectForm.article[locale]();
      case 'seo.title':
        return this.projectForm.seo.title[locale]();
      case 'seo.description':
        return this.projectForm.seo.description[locale]();
      case 'seo.keywords':
        return this.projectForm.seo.keywords[locale]();
      case 'cover.alt':
        return this.projectForm.cover.alt[locale]();
      case 'cover.phone.alt':
        return this.projectForm.cover.phone.alt[locale]();
      case 'title':
      case 'summary':
      case 'lead':
      case 'client':
      case 'role':
      case 'place':
        return this.projectForm[key][locale]();
    }
  }

  /**
   * Method revealErrors
   *
   * @description
   * After a refused submission or write, shows every error, switches each bilingual field whose shown
   * language is valid to its other language when that one holds an error, so that no error stays
   * hidden, then focuses the first one.
   */
  private revealErrors(): void {
    this.projectForm().markAsTouched();
    this.refused.set(this.projectForm().invalid());
    const shown: Record<LocalizedField, ContentLocale> = { ...this.shown() };
    for (const key of LOCALIZED_FIELDS) {
      const current: ContentLocale = shown[key];
      const other: ContentLocale = current === 'fr' ? 'en' : 'fr';
      if (!this.fieldOf(key, current).invalid() && this.fieldOf(key, other).invalid())
        shown[key] = other;
    }
    this.shown.set(shown);
    this.focusFirstError();
  }

  /**
   * Method focusFirstError
   *
   * @description
   * Focuses the first field in error once rendered: in the sheet of the shared settings when it is open
   * and holds one, else in the form, else in the settings beside it. An error without a field on the
   * page (settings in a closed sheet, a missing image) focuses the alert that names it.
   */
  private focusFirstError(): void {
    afterNextRender(
      {
        read: (): void => {
          const settings: HTMLElement | undefined = this.settingsFields()?.nativeElement;
          const inSheet: boolean = !!settings?.closest('[aria-modal="true"]');
          const target: HTMLElement | null =
            (inSheet ? firstError(settings) : null) ??
            firstError(this.host.nativeElement) ??
            firstError(settings) ??
            this.alert()?.nativeElement ??
            null;
          if (!target) return;
          if (inSheet && !settings?.contains(target)) this.settingsLeft.emit();
          focusError(target, this.figureAtFault(target));
        },
      },
      { injector: this.injector },
    );
  }

  /**
   * Method figureAtFault
   *
   * @description
   * Badge of the first image without alternative text, when that is the error of the article: its
   * message is under a body that may be much taller than the window.
   *
   * @param {HTMLElement} target - Control in error.
   *
   * @returns {HTMLElement | null} Badge, or `null` for any other error.
   */
  private figureAtFault(target: HTMLElement): HTMLElement | null {
    const missing: boolean = this.projectForm.article[this.shown().article]()
      .errors()
      .some((error: { readonly kind: string }): boolean => error.kind === 'figureAlt');
    return missing ? target.querySelector<HTMLElement>('[data-slot="missing-alt"]') : null;
  }

  /**
   * Method serverError
   *
   * @description
   * Maps an API violation to its form field while the field still holds the submitted value: an
   * article document path to the editor of its language, an unlocalized path to the French field.
   *
   * @param {string} field - Form field path, such as `title.fr` or `article.en`.
   * @param {unknown} value - Current value of the field.
   *
   * @returns {{ kind: string; message: string } | null} The server error, or `null`.
   */
  private serverError(field: string, value: unknown): { kind: string; message: string } | null {
    const sent: ProjectFormValues | null = this.sentValues();
    if (!sent) return null;
    const read: (model: ProjectFormValues) => unknown = (model: ProjectFormValues): unknown =>
      field
        .split('.')
        .reduce<unknown>(
          (current: unknown, key: string): unknown =>
            current && typeof current === 'object'
              ? (current as Record<string, unknown>)[key]
              : undefined,
          model,
        );
    const before: unknown = read(sent);
    if (
      before !== value &&
      (typeof value !== 'object' || JSON.stringify(before) !== JSON.stringify(value))
    )
      return null;
    const error: { readonly field: string; readonly message: string } | undefined =
      this.serverErrors().find(
        (error: { readonly field: string; readonly message: string }): boolean => {
          const path: string = serverPath(error.field);
          if (field.startsWith('taxonomy.') && field.endsWith('.label.fr')) {
            const taxon: string = field.slice(0, -9);
            if (path === taxon || path === `${taxon}.key`) return true;
          }
          return path === field || (field.endsWith('.fr') && path === field.slice(0, -3));
        },
      );
    return error ? { kind: 'server', message: error.message } : null;
  }
  // #endregion
}

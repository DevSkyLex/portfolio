import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  LOCALE_ID,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  type InputSignal,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideExternalLink,
  lucideFileQuestion,
  lucideLanguages,
  lucideTriangleAlert,
} from '@ng-icons/lucide';
import {
  AdminProjectsStore,
  type AdminProject,
  type EditorialArticle,
} from '@vfortin/content-web-data-access/admin';
import {
  ALERT_IMPORTS,
  ButtonDirective,
  CONTENT_LOCALE_LABELS,
  EMPTY_IMPORTS,
  FormAlertsComponent,
  KeyComponent,
  PAGE_HEADER_IMPORTS,
  restoreFocus,
  SETTINGS_SECTION,
  SkeletonDirective,
  TileDirective,
  ToastService,
  ToggleGroupDirective,
  ToggleGroupItemDirective,
  type ContentLocale,
  type FormFailure,
} from '@vfortin/ui';
import { ARTICLE_PREVIEW_ROOM } from '@internal/content-web-feature-admin/lib/constants/article-preview-room.constants';
import { ArticlePreviewComponent } from '@internal/content-web-feature-admin/lib/ui/components/article-preview/article-preview.component';
import { missingLabel } from '@internal/content-web-feature-admin/lib/utils/missing-label/missing-label.utils';
import { projectPublicPath } from '@internal/content-web-feature-admin/lib/utils/project-public-path/project-public-path.utils';
import { withSiteRebuildNotice } from '@internal/content-web-feature-admin/lib/utils/site-rebuild/site-rebuild.utils';

/** What the page has to say: the article, or why it does not show. */
type PreviewState = 'loading' | 'article' | 'untranslated' | 'gone' | 'failed';

/** Article received, with the language it was asked in. */
interface Reading {
  readonly locale: ContentLocale;
  readonly article: EditorialArticle;
}

/**
 * Component AdminArticlePreviewPageComponent
 * @class AdminArticlePreviewPageComponent
 *
 * @description
 * An article as the site will show it, from its last saved version (D62), in French or in English, before or after its
 * publication. The service answers in French where the English is missing: the page then says which texts are missing,
 * and shows no article at all when there is no English one. A draft is published from here, once it is complete.
 */
@Component({
  selector: 'content-admin-article-preview-page',
  imports: [
    ALERT_IMPORTS,
    ArticlePreviewComponent,
    ButtonDirective,
    EMPTY_IMPORTS,
    FormAlertsComponent,
    KeyComponent,
    NgIcon,
    PAGE_HEADER_IMPORTS,
    RouterLink,
    SkeletonDirective,
    TileDirective,
    ToggleGroupDirective,
    ToggleGroupItemDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AdminProjectsStore],
  host: { class: 'flex min-h-dvh flex-col' },
  templateUrl: './admin-article-preview-page.component.html',
})
export class AdminArticlePreviewPageComponent {
  // #region Properties
  /**
   * Property id
   * @readonly
   *
   * @description
   * Identifier of the article, from the route.
   *
   * @type {InputSignal<string>}
   */
  public readonly id: InputSignal<string> = input.required<string>();

  /**
   * Property store
   * @readonly
   *
   * @description
   * Reads the article and its preview, and publishes it.
   */
  protected readonly store: InstanceType<typeof AdminProjectsStore> =
    inject<InstanceType<typeof AdminProjectsStore>>(AdminProjectsStore);

  /**
   * Property localeId
   * @readonly
   *
   * @description
   * Language of the administration: the first one shown, and the one of the public page.
   *
   * @type {string}
   */
  private readonly localeId: string = inject<string>(LOCALE_ID);

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Language asked for.
   *
   * @type {WritableSignal<ContentLocale>}
   */
  protected readonly locale: WritableSignal<ContentLocale> = signal<ContentLocale>(
    this.localeId.toLowerCase().startsWith('en') ? 'en' : 'fr',
  );

  /**
   * Property shown
   * @readonly
   *
   * @description
   * Last article received. It stays while the other language loads.
   *
   * @type {WritableSignal<Reading | null>}
   */
  protected readonly shown: WritableSignal<Reading | null> = signal<Reading | null>(null);

  /**
   * Property project
   * @readonly
   *
   * @description
   * The article as the administration knows it: its status, its version and what it lacks.
   *
   * @type {Signal<AdminProject | null>}
   */
  protected readonly project: Signal<AdminProject | null> = computed<AdminProject | null>(
    (): AdminProject | null =>
      this.store.projects().find(({ id }: AdminProject): boolean => id === this.id()) ?? null,
  );

  /**
   * Property missing
   * @readonly
   *
   * @description
   * Names of the texts without which the article cannot be published.
   *
   * @type {Signal<readonly string[]>}
   */
  protected readonly missing: Signal<readonly string[]> = computed<readonly string[]>(
    (): readonly string[] => (this.project()?.missing ?? []).map(missingLabel),
  );

  /**
   * Property borrowed
   * @readonly
   *
   * @description
   * Whether the English article shows French texts.
   *
   * @type {Signal<boolean>}
   */
  protected readonly borrowed: Signal<boolean> = computed<boolean>(
    (): boolean =>
      this.shown()?.locale === 'en' &&
      (this.project()?.missing ?? []).some((path: string): boolean => path.endsWith('.en')),
  );

  /**
   * Property failure
   * @readonly
   *
   * @description
   * Why the article could not be read.
   *
   * @type {Signal<FormFailure | null>}
   */
  protected readonly failure: Signal<FormFailure | null> = computed<FormFailure | null>(
    (): FormFailure | null =>
      this.store.loadCallState().error ?? this.store.previewCallState().error ?? null,
  );

  /**
   * Property state
   * @readonly
   *
   * @description
   * What shows under the bar.
   *
   * @type {Signal<PreviewState>}
   */
  protected readonly state: Signal<PreviewState> = computed<PreviewState>((): PreviewState => {
    const failure: FormFailure | null = this.failure();
    if (failure) return failure.status === 404 ? 'gone' : 'failed';
    const project: AdminProject | null = this.project();
    if (!project || !this.shown()) return 'loading';
    return this.locale() === 'en' && project.missing.includes('article.en')
      ? 'untranslated'
      : 'article';
  });

  /**
   * Property localeNames
   * @readonly
   *
   * @description
   * Names of the two languages, each in its own.
   *
   * @type {Readonly<Record<ContentLocale, string>>}
   */
  protected readonly localeNames: Readonly<Record<ContentLocale, string>> = CONTENT_LOCALE_LABELS;

  /**
   * Property localeClasses
   * @readonly
   *
   * @description
   * Item of the language toggle: the one of the period of the dashboard.
   *
   * @type {string}
   */
  protected readonly localeClasses: string =
    'relative h-8 min-w-0 rounded-full border-0 px-3.5 text-sm/5 outline-2 focus-visible:outline-accent/55 @max-[640px]:px-2 pointer-coarse:h-9 pointer-coarse:min-w-10 pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-0.5';

  /**
   * Property room
   * @readonly
   *
   * @description
   * Classes of what stands above the article or in its place, on its measure.
   *
   * @type {string}
   */
  protected readonly room: string = ARTICLE_PREVIEW_ROOM;

  /**
   * Property settings
   * @readonly
   *
   * @description
   * Classes of a notice in a tile.
   */
  protected readonly settings: typeof SETTINGS_SECTION = SETTINGS_SECTION;

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icons of the page.
   */
  protected readonly icons: {
    readonly gone: typeof lucideFileQuestion;
    readonly incomplete: typeof lucideTriangleAlert;
    readonly open: typeof lucideExternalLink;
    readonly untranslated: typeof lucideLanguages;
  } = {
    gone: lucideFileQuestion,
    incomplete: lucideTriangleAlert,
    open: lucideExternalLink,
    untranslated: lucideLanguages,
  } as const;

  /**
   * Property host
   * @readonly
   *
   * @description
   * Element of the page, searched for the place of the focus once the button pressed is gone.
   *
   * @type {HTMLElement}
   */
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property toasts
   * @readonly
   *
   * @description
   * Reports the publication.
   *
   * @type {ToastService}
   */
  private readonly toasts: ToastService = inject<ToastService>(ToastService);

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Runs the move of the focus after the render that follows an answer.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Reads the article of the route, and drops an answer that comes after the page is left.
   */
  public constructor() {
    effect((): void => {
      this.id();
      untracked((): void => {
        this.shown.set(null);
        void this.load();
      });
    });
    inject<DestroyRef>(DestroyRef).onDestroy((): void => this.store.cancelRead());
  }
  // #endregion

  // #region Methods
  /**
   * Method load
   * @method load
   *
   * @description
   * Reads the article and its preview.
   *
   * @returns {Promise<void>} Completion after both answers.
   */
  private async load(): Promise<void> {
    await Promise.all([this.store.loadOne(this.id()), this.read()]);
  }

  /**
   * Method retry
   * @method retry
   *
   * @description
   * Reads the article again after a failure. The button pressed leaves with its alert.
   *
   * @returns {Promise<void>} Completion after both answers.
   */
  protected async retry(): Promise<void> {
    await this.load();
    this.keepFocus();
  }

  /**
   * Method selectLocale
   * @method selectLocale
   *
   * @description
   * Shows the article in the other language; after a failure, reads it whole again.
   *
   * @param {unknown} value - Value of the pressed item.
   *
   * @returns {void}
   */
  protected selectLocale(value: unknown): void {
    if ((value !== 'fr' && value !== 'en') || value === this.locale()) return;
    this.locale.set(value);
    void (this.failure() ? this.load() : this.read());
  }

  /**
   * Method publicPath
   * @method publicPath
   *
   * @description
   * Address of the article on the site.
   *
   * @param {AdminProject} project - Published article.
   *
   * @returns {string} Root-relative path.
   */
  protected publicPath(project: AdminProject): string {
    return projectPublicPath(project.slug, this.localeId);
  }

  /**
   * Method publish
   * @method publish
   *
   * @description
   * Publishes the version that shows. When it is no longer the stored one, reads the article again and warns.
   *
   * @returns {Promise<void>} Completion after the write and any reload.
   */
  protected async publish(): Promise<void> {
    const project: AdminProject | null = this.project();
    if (!project || this.store.writing()) return;
    if (await this.store.publish(project)) {
      this.toasts.success(
        $localize`:@@admin.projects.toast.published:«\u00a0${project.title.fr}:title:\u00a0» publié.`,
        { description: withSiteRebuildNotice() },
      );
    } else if (this.store.conflict() || this.store.writeError()?.status === 404) {
      this.toasts.warning(
        $localize`:@@admin.article.preview.toast.conflict:L’article a été modifié entre-temps\u00a0: l’aperçu a été rechargé.`,
      );
      this.store.resetWriteState();
      await this.load();
    } else {
      const error: FormFailure | null | undefined = this.store.writeError();
      if (error) this.toasts.error(error.message);
    }
    this.keepFocus();
  }

  /**
   * Method keepFocus
   * @method keepFocus
   *
   * @description
   * Gives the keyboard a place once the answer has come: the button pressed was disabled meanwhile, or is gone. It
   * is « Réessayer » after a failed read, else the first action left on the page: the publication or the link to the
   * public page, the link to the editor, or the one to the list.
   *
   * @returns {void}
   */
  private keepFocus(): void {
    restoreFocus(
      this.host,
      this.state() === 'failed' ? 'ui-form-alerts button' : '[data-main-action]:not(:disabled)',
      this.injector,
    );
  }

  /**
   * Method read
   * @method read
   *
   * @description
   * Reads the article in the language asked for.
   *
   * @returns {Promise<void>} Completion after the answer.
   */
  private async read(): Promise<void> {
    const locale: ContentLocale = this.locale();
    const article: EditorialArticle | null = await this.store.preview(this.id(), locale);
    if (article) this.shown.set({ locale, article });
  }
  // #endregion
}

import {
  ChangeDetectionStrategy,
  Component,
  effect,
  untracked,
  DestroyRef,
  ElementRef,
  Injector,
  LOCALE_ID,
  computed,
  inject,
  input,
  signal,
  viewChild,
  type InputSignalWithTransform,
  type WritableSignal,
  type Signal,
  type TemplateRef,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DOCUMENT } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideCopy,
  lucideEllipsis,
  lucideExternalLink,
  lucideEye,
  lucidePanelRight,
  lucideTrash2,
} from '@ng-icons/lucide';
import {
  type AdminMedia,
  type AdminProject,
  type ProjectDraft,
  type PublicationTaxonomyDraft,
  AdminMediaApiService,
  AdminProjectsApiService,
  AdminProjectsStore,
  PROJECT_ARTICLE_CATEGORY,
  articleTags,
  toProjectDraft,
} from '@vfortin/content-web-data-access/admin';
import { TECHS } from '@vfortin/content-web-ui';
import { firstValueFrom } from 'rxjs';
import {
  ButtonDirective,
  ConfirmDialogService,
  DropdownMenuContentDirective,
  DropdownMenuItemDirective,
  DropdownMenuSeparatorDirective,
  DropdownMenuTriggerDirective,
  FormAlertsComponent,
  modalOpen,
  PAGE_HEADER_IMPORTS,
  ResizableHandleComponent,
  ResizableLayoutService,
  ResizablePanelDirective,
  ResizablePanelGroupDirective,
  restoreFocus,
  savedId,
  SheetHeaderDirective,
  SheetService,
  SheetTitleDirective,
  SkeletonDirective,
  TileDirective,
  ToastService,
  TooltipDirective,
  type DialogRef,
  type PanelSize,
} from '@vfortin/ui';
import { EMPTY_PROJECT_DRAFT } from '@internal/content-web-feature-admin/lib/constants/empty-project-draft.constants';
import {
  PROJECT_EDITOR_LAYOUT,
  PROJECT_EDITOR_NARROW_QUERY,
  PROJECT_EDITOR_TILE,
} from '@internal/content-web-feature-admin/lib/constants/project-editor-layout.constants';
import { ProjectPropertiesPanelComponent } from '@internal/content-web-feature-admin/lib/ui/components/project-properties-panel/project-properties-panel.component';
import { ProjectFormComponent } from '@internal/content-web-feature-admin/lib/ui/forms/project-form/project-form.component';
import type { ProjectFormValues } from '@internal/content-web-feature-admin/lib/ui/forms/project-form/models/project-form-values.model';
import type { SectionLink } from '@internal/content-web-feature-admin/lib/models/section-link/section-link.interface';
import { ProjectStatusComponent } from '@internal/content-web-feature-admin/lib/ui/components/project-status/project-status.component';
import { SectionNavComponent } from '@internal/content-web-feature-admin/lib/ui/components/section-nav/section-nav.component';
import type { ArticleImageUpload } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/article-image-upload.type';
import {
  deletedMessage,
  deletionConfirmation,
} from '@internal/content-web-feature-admin/lib/utils/article-deletion/article-deletion.utils';
import { missingLabel } from '@internal/content-web-feature-admin/lib/utils/missing-label/missing-label.utils';
import { mediaUploadError } from '@internal/content-web-feature-admin/lib/utils/media-upload-error/media-upload-error.utils';
import { projectPublicPath } from '@internal/content-web-feature-admin/lib/utils/project-public-path/project-public-path.utils';
import { withSiteRebuildNotice } from '@internal/content-web-feature-admin/lib/utils/site-rebuild/site-rebuild.utils';
import { editableArticleTags } from '@internal/content-web-feature-admin/lib/utils/article-tags/article-tags.utils';

/** Media query of the header without room for its labels, matching its `@max-[640px]` container variants. */
const PHONE_QUERY: string = '(max-width: 639.98px)';

/**
 * Component AdminProjectEditPageComponent
 * @class AdminProjectEditPageComponent
 *
 * @description
 * Project editor route: loads the project, saves the form's values with `If-Match`, toggles the
 * publication of a clean form and saves on Ctrl/Cmd+S (D36). The save bar says that a save succeeded;
 * a creation, a publication, an unpublication and every failure are toasts, with the update notice when
 * the public site changes; a version conflict stays an inline alert offering to reload. A new article is written here
 * too, at `new`: its first save gives the page its address without moving it, caret included. It uploads the
 * article and cover images (D40) and keeps the uploaded media beside the project's, so that a new image
 * shows before saving.
 * The page header holds the status, the actions and one in-page link per section of the form
 * (`content-section-nav`): the preview of a draft or the public page, the publication, then in a menu the copy, which
 * opens in this editor, and the deletion of a draft (D62). The properties panel, which also holds the form's shared settings, sits
 * beside the form behind a separator whose position is remembered per viewer, or in a right sheet
 * opened from the header below 1180 px. While it loads, skeletons hold the header and first fields in place; a missing
 * project (404) links back to the list, any other failure offers to try again.
 */
@Component({
  selector: 'content-admin-project-edit-page',
  imports: [
    ButtonDirective,
    DropdownMenuContentDirective,
    DropdownMenuItemDirective,
    DropdownMenuSeparatorDirective,
    DropdownMenuTriggerDirective,
    FormAlertsComponent,
    NgIcon,
    PAGE_HEADER_IMPORTS,
    ProjectFormComponent,
    ProjectPropertiesPanelComponent,
    ProjectStatusComponent,
    ResizableHandleComponent,
    ResizablePanelDirective,
    ResizablePanelGroupDirective,
    RouterLink,
    SectionNavComponent,
    SheetHeaderDirective,
    SheetTitleDirective,
    SkeletonDirective,
    TileDirective,
    TooltipDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AdminProjectsStore],
  host: {
    class: 'flex min-h-dvh flex-col',
    '(window:keydown.control.s)': 'shortcut($event)',
    '(window:keydown.meta.s)': 'shortcut($event)',
    '(window:beforeunload)': 'beforeUnload($event)',
  },
  templateUrl: './admin-project-edit-page.component.html',
})
export class AdminProjectEditPageComponent {
  /** Classes of the tiles. */
  protected readonly tile: typeof PROJECT_EDITOR_TILE = PROJECT_EDITOR_TILE;

  protected readonly collectionLabel: string = $localize`:@@admin.articles.title:Articles`;
  // #region Properties
  /**
   * Property id
   * @readonly
   *
   * @description
   * Project identifier from the route, none for an article that is not saved yet.
   *
   * @type {InputSignalWithTransform<string | undefined, string | undefined>}
   */
  public readonly id: InputSignalWithTransform<string | undefined, string | undefined> = input<
    string | undefined,
    string | undefined
  >(undefined, { transform: savedId });

  /**
   * Property creating
   * @readonly
   *
   * @description
   * Whether the page holds an article that is not saved yet; its first save ends it, before the address changes.
   */
  protected readonly creating: Signal<boolean> = computed<boolean>(
    (): boolean => !this.id() && !this.project(),
  );

  private readonly router: Router = inject<Router>(Router);

  private readonly route: ActivatedRoute = inject<ActivatedRoute>(ActivatedRoute);

  // Set while a creation or a deletion moves to its address, so that it asks nothing.
  private leaving: boolean = false;

  /**
   * Property store
   * @readonly
   *
   * @description
   * Page-scoped state and commands for loading and revising the project.
   *
   * @type {InstanceType<typeof AdminProjectsStore>}
   */
  protected readonly store: InstanceType<typeof AdminProjectsStore> =
    inject<InstanceType<typeof AdminProjectsStore>>(AdminProjectsStore);

  /**
   * Property confirmations
   * @readonly
   *
   * @description
   * Asks before unpublishing, like the project list (D37).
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
   * Announces each request's outcome through the toaster of the admin layout.
   *
   * @type {ToastService}
   */
  private readonly toasts: ToastService = inject<ToastService>(ToastService);

  /**
   * Property localeId
   * @readonly
   *
   * @description
   * Locale of the running build, which picks the public page « Voir la page » opens.
   *
   * @type {string}
   */
  private readonly localeId: string = inject<string>(LOCALE_ID);

  /**
   * Property saveFirst
   * @readonly
   *
   * @description
   * Title of the publication button while the form holds unsaved changes.
   *
   * @type {string}
   */
  protected readonly createLabel: string = $localize`:@@admin.article.create.title:Nouvel article`;

  protected readonly saveFirst: string = $localize`:@@admin.project.publish.saveFirst:Enregistrez d’abord les modifications.`;

  /**
   * Property mediaApi
   * @readonly
   *
   * @description
   * Uploads the images of the article and the cover.
   *
   * @type {AdminMediaApiService}
   */
  private readonly mediaApi: AdminMediaApiService =
    inject<AdminMediaApiService>(AdminMediaApiService);

  private readonly articleApi: AdminProjectsApiService =
    inject<AdminProjectsApiService>(AdminProjectsApiService);
  private readonly destroyRef: DestroyRef = inject<DestroyRef>(DestroyRef);
  private readonly taxonomySource: WritableSignal<readonly AdminProject[]> = signal([]);
  private taxonomyRequested: boolean = false;
  protected readonly categoryChoices: Signal<readonly PublicationTaxonomyDraft['category'][]> =
    computed(() => this.taxonomyChoices('category'));
  protected readonly tagChoices: Signal<readonly PublicationTaxonomyDraft['category'][]> = computed(
    () => this.taxonomyChoices('tags'),
  );

  /**
   * Property uploaded
   * @readonly
   *
   * @description
   * Media uploaded on this page, by id, until a saved project lists them.
   *
   * @type {WritableSignal<ReadonlyMap<string, AdminMedia>>}
   */
  private readonly uploaded: WritableSignal<ReadonlyMap<string, AdminMedia>> = signal<
    ReadonlyMap<string, AdminMedia>
  >(new Map<string, AdminMedia>());

  /**
   * Property media
   * @readonly
   *
   * @description
   * Media known to the editor: the project's and the ones uploaded since it loaded.
   *
   * @type {Signal<ReadonlyMap<string, AdminMedia>>}
   */
  protected readonly media: Signal<ReadonlyMap<string, AdminMedia>> = computed<
    ReadonlyMap<string, AdminMedia>
  >((): ReadonlyMap<string, AdminMedia> => {
    const known: Map<string, AdminMedia> = new Map<string, AdminMedia>(this.uploaded());
    for (const item of this.project()?.media ?? []) known.set(item.id, item);
    return known;
  });

  /**
   * Property upload
   * @readonly
   *
   * @description
   * Image upload given to the form: stores the file, remembers the media and resolves to it, or
   * rejects with a localized reason (too large, unsupported format, unreachable service).
   *
   * @type {ArticleImageUpload}
   */
  protected readonly upload: ArticleImageUpload = async (file: File): Promise<AdminMedia> => {
    try {
      const media: AdminMedia = await firstValueFrom(this.mediaApi.upload(file));
      this.uploaded.update(
        (known: ReadonlyMap<string, AdminMedia>): ReadonlyMap<string, AdminMedia> =>
          new Map<string, AdminMedia>(known).set(media.id, media),
      );
      return media;
    } catch (error) {
      throw new Error(mediaUploadError(error));
    }
  };

  /**
   * Property project
   * @readonly
   *
   * @description
   * Project as last loaded or written, or `null` before a successful load.
   *
   * @type {WritableSignal<AdminProject | null>}
   */
  protected readonly project: WritableSignal<AdminProject | null> = signal<AdminProject | null>(
    null,
  );

  /**
   * Property values
   * @readonly
   *
   * @description
   * Form values of the current project; each new project resets the form.
   *
   * @type {Signal<ProjectFormValues | null>}
   */
  protected readonly values: Signal<ProjectFormValues | null> = computed<ProjectDraft | null>(
    (): ProjectDraft | null => {
      const project: AdminProject | null = this.project();
      if (project) {
        const draft: ProjectDraft = toProjectDraft(project);
        return {
          ...draft,
          taxonomy: { ...draft.taxonomy, tags: editableArticleTags(draft.taxonomy.tags) },
        };
      }
      return this.creating()
        ? {
            ...EMPTY_PROJECT_DRAFT,
            period: { start: { year: new Date().getFullYear(), month: null }, end: null },
            client: { fr: 'Publication personnelle', en: 'Personal publication' },
            role: { fr: 'Auteur', en: 'Author' },
            place: { fr: 'En ligne', en: 'Online' },
          }
        : null;
    },
  );

  /**
   * Property dirty
   * @readonly
   *
   * @description
   * Whether the form holds unsaved changes; publication waits for a clean form.
   *
   * @type {Signal<boolean>}
   */
  protected readonly dirty: Signal<boolean> = computed<boolean>(
    (): boolean => this.form()?.dirty() ?? false,
  );

  /**
   * Property document
   * @readonly
   *
   * @description
   * Document whose window answers the narrow layout query.
   *
   * @type {Document}
   */
  private readonly document: Document = inject<Document>(DOCUMENT);

  /**
   * Property layouts
   * @readonly
   *
   * @description
   * Per-viewer storage of the split between the form and the properties panel.
   *
   * @type {ResizableLayoutService}
   */
  private readonly layouts: ResizableLayoutService =
    inject<ResizableLayoutService>(ResizableLayoutService);

  /**
   * Property splitLayout
   * @readonly
   *
   * @description
   * Default split, bounds and storage key of the form and the properties panel.
   */
  protected readonly splitLayout: typeof PROJECT_EDITOR_LAYOUT = PROJECT_EDITOR_LAYOUT;

  /**
   * Property panelWidth
   * @readonly
   *
   * @description
   * Last properties panel width in pixels, read from storage before the first render so the panel
   * starts at its remembered width (352 px by default, or after a percentage layout stored before),
   * and kept in step with each save so the panels created again for another project reuse it.
   *
   * @type {WritableSignal<number>}
   */
  protected readonly panelWidth: WritableSignal<number> = signal<number>(
    this.layouts.readPixels(PROJECT_EDITOR_LAYOUT),
  );

  /**
   * Property panelDefault
   * @readonly
   *
   * @description
   * Properties panel width bound to its panel, as a pixel size; the form takes the rest.
   *
   * @type {Signal<PanelSize>}
   */
  protected readonly panelDefault: Signal<PanelSize> = computed<PanelSize>(
    (): PanelSize => `${this.panelWidth()}px` as const,
  );

  /**
   * Property narrow
   * @readonly
   *
   * @description
   * Whether the properties move to the sheet, which removes the separator; `false` where `matchMedia`
   * is unavailable.
   *
   * @type {WritableSignal<boolean>}
   */
  protected readonly narrow: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property phone
   * @readonly
   *
   * @description
   * Whether the header is too narrow for the link to the page of the article, which its menu then holds; `false`
   * where `matchMedia` is unavailable.
   *
   * @type {WritableSignal<boolean>}
   */
  protected readonly phone: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property sheets
   * @readonly
   *
   * @description
   * Opens the properties sheet below 1180 px.
   *
   * @type {SheetService}
   */
  private readonly sheets: SheetService = inject<SheetService>(SheetService);

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Page injector handed to the sheet, whose content renders the page's form settings.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);

  /**
   * Property host
   * @readonly
   *
   * @description
   * Element of the page, searched for the place of the focus once « Réessayer » is gone.
   *
   * @type {HTMLElement}
   */
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property propertiesTemplate
   * @readonly
   *
   * @description
   * Content of the properties sheet.
   *
   * @type {Signal<TemplateRef<unknown> | undefined>}
   */
  private readonly propertiesTemplate: Signal<TemplateRef<unknown> | undefined> = viewChild<
    TemplateRef<unknown> | undefined
  >('properties');

  /**
   * Property propertiesSheet
   *
   * @description
   * Open properties sheet, `null` while closed.
   *
   * @type {DialogRef<unknown> | null}
   */
  private propertiesSheet: DialogRef<unknown> | null = null;

  /**
   * Property propertiesOpen
   * @readonly
   *
   * @description
   * Whether the properties sheet is open, for the trigger's `aria-expanded`.
   *
   * @type {WritableSignal<boolean>}
   */
  protected readonly propertiesOpen: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icons of the header actions.
   */
  protected readonly icons: {
    readonly duplicate: typeof lucideCopy;
    readonly more: typeof lucideEllipsis;
    readonly open: typeof lucideExternalLink;
    readonly preview: typeof lucideEye;
    readonly properties: typeof lucidePanelRight;
    readonly remove: typeof lucideTrash2;
  } = {
    duplicate: lucideCopy,
    more: lucideEllipsis,
    open: lucideExternalLink,
    preview: lucideEye,
    properties: lucidePanelRight,
    remove: lucideTrash2,
  } as const;

  /**
   * Property form
   * @readonly
   *
   * @description
   * Project form, present once the project has loaded.
   *
   * @type {Signal<ProjectFormComponent | undefined>}
   */
  private readonly form: Signal<ProjectFormComponent | undefined> = viewChild<
    ProjectFormComponent | undefined
  >(ProjectFormComponent);

  /**
   * Property settings
   * @readonly
   *
   * @description
   * Shared settings of the form (cover, period, site, home-page feature), which the properties
   * panel renders while they stay bound to the form; `null` until the form exists.
   *
   * @type {Signal<TemplateRef<unknown> | null>}
   */
  protected readonly settings: Signal<TemplateRef<unknown> | null> =
    computed<TemplateRef<unknown> | null>(
      (): TemplateRef<unknown> | null => this.form()?.settings() ?? null,
    );

  /**
   * Property sections
   * @readonly
   *
   * @description
   * Sections of the form for the links of the page header, none until the form exists.
   *
   * @type {Signal<readonly SectionLink[]>}
   */
  protected readonly sections: Signal<readonly SectionLink[]> = computed<readonly SectionLink[]>(
    (): readonly SectionLink[] => this.form()?.sections() ?? [],
  );
  // #endregion

  // #region Constructor
  /**
   * Constructor
   *
   * @description
   * Replaces the current projection for every routed identity and ignores obsolete responses. The address
   * that an article has just been given by its first save changes nothing.
   */
  public constructor() {
    const destroy: DestroyRef = inject<DestroyRef>(DestroyRef);
    effect((onCleanup): void => {
      const id: string | undefined = this.id();
      let active: boolean = true;
      onCleanup((): void => {
        active = false;
      });
      untracked((): void => {
        if (id !== undefined && id === this.project()?.id) return;
        this.propertiesSheet?.close();
        this.project.set(null);
        this.store.resetWriteState();
        if (id === undefined) return;
        void this.store.loadOne(id).then((project: AdminProject | null): void => {
          if (active && project) this.project.set(project);
        });
      });
    });
    destroy.onDestroy((): void => {
      this.store.cancelRead();
      this.propertiesSheet?.close();
    });
    this.watchWidth(destroy);
    this.followTitle();
  }
  // #endregion

  /** Loads available classification terms when an editor first opens a taxonomy selector. */
  protected loadTaxonomyChoices(): void {
    if (this.taxonomyRequested) return;
    this.taxonomyRequested = true;
    this.articleApi
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (articles: AdminProject[]): void => this.taxonomySource.set(articles),
        error: (): void => {
          this.taxonomyRequested = false;
        },
      });
  }

  private taxonomyChoices(kind: 'category' | 'tags'): PublicationTaxonomyDraft['category'][] {
    const choices: Map<string, PublicationTaxonomyDraft['category']> = new Map();
    if (kind === 'category') choices.set(PROJECT_ARTICLE_CATEGORY.key, PROJECT_ARTICLE_CATEGORY);
    const current: AdminProject | null = this.project();
    const articles: readonly AdminProject[] = current
      ? [current, ...this.taxonomySource()]
      : this.taxonomySource();
    for (const article of articles) {
      const taxonomy: AdminProject['taxonomy'] = article.taxonomy;
      const terms: readonly (NonNullable<AdminProject['taxonomy']>['category'] | undefined)[] =
        kind === 'category' ? [taxonomy?.category] : editableArticleTags(articleTags(article));
      for (const term of terms) {
        if (term && !choices.has(term.key)) {
          choices.set(term.key, {
            key: term.key,
            label: { fr: term.label.fr, en: term.label.en ?? '' },
          });
        }
      }
    }
    if (kind === 'tags') {
      for (const [key, { label }] of Object.entries(TECHS)) {
        if (!choices.has(key)) choices.set(key, { key, label: { fr: label, en: label } });
      }
    }
    return [...choices.values()].sort((left, right) =>
      left.label.fr.localeCompare(right.label.fr, 'fr'),
    );
  }

  // #region Methods
  /**
   * Method publicPath
   * @method publicPath
   *
   * @description
   * Public page of the published project, in the admin's language.
   *
   * @param {AdminProject} project - Edited project.
   *
   * @returns {string} Root-relative path.
   */
  protected publicPath(project: AdminProject): string {
    return projectPublicPath(project.slug, this.localeId);
  }

  /**
   * Method openProperties
   * @method openProperties
   *
   * @description
   * Opens the properties in a narrow right sheet whose title takes the focus first, as the inbox's
   * reading sheet does: the cover button would otherwise be the first stop. The sheet takes the ground of the page, on
   * which the tiles of the properties stand.
   */
  protected openProperties(): void {
    const template: TemplateRef<unknown> | undefined = this.propertiesTemplate();
    if (!template || this.propertiesSheet) return;
    const sheet: DialogRef<unknown> = this.sheets.open(template, {
      side: 'right',
      class: 'max-w-88 gap-5 bg-surface p-5',
      autoFocus: 'first-heading',
      injector: this.injector,
    });
    this.propertiesSheet = sheet;
    this.propertiesOpen.set(true);
    sheet.closed.subscribe((): void => {
      this.propertiesSheet = null;
      this.propertiesOpen.set(false);
    });
  }

  /**
   * Method closeProperties
   * @method closeProperties
   *
   * @description
   * Closes the « Propriétés » sheet when an error to correct is in the form behind it.
   */
  protected closeProperties(): void {
    this.propertiesSheet?.close();
  }

  /**
   * Method saveSplit
   * @method saveSplit
   *
   * @description
   * Remembers the properties panel width after a drag, a key press or a reset on the separator; a
   * width not measured yet is not saved.
   *
   * @param {number | undefined} width - Properties panel width in pixels.
   */
  protected saveSplit(width: number | undefined): void {
    if (!width) return;
    this.panelWidth.set(Math.round(width));
    this.layouts.writePixels(PROJECT_EDITOR_LAYOUT, width);
  }

  /**
   * Method resetSplit
   * @method resetSplit
   *
   * @description
   * Restores the default panel width (352 px) on a double click of the separator, then saves it.
   *
   * @param {ResizablePanelGroupDirective} group - Group of the form and the properties panel.
   * @param {ResizableHandleComponent} handle - Separator between them.
   */
  protected resetSplit(
    group: ResizablePanelGroupDirective,
    handle: ResizableHandleComponent,
  ): void {
    // The delta applies to the form, before the handle: the panel grows when the form shrinks.
    const width: number = PROJECT_EDITOR_LAYOUT.pixels.default;
    group.resizePixels(handle, (group.pixelSizes()[1] ?? width) - width);
    group.commit();
  }

  /**
   * Method canLeave
   *
   * @description
   * Blocks navigation during accepted writes and asks before discarding a dirty draft.
   *
   * @returns {Promise<boolean>} Whether route deactivation is accepted.
   */
  public async canLeave(): Promise<boolean> {
    if (this.leaving) return true;
    if (this.store.writing()) return false;
    if (!this.dirty()) return true;
    const accepted: boolean = await this.confirmations.confirm({
      title: $localize`:@@admin.project.leave.confirmTitle:Quitter sans enregistrer\u00a0?`,
      description: $localize`:@@admin.project.unsaved.lost:Les modifications de cet article seront perdues.`,
      confirmLabel: $localize`:@@admin.project.leave.confirmLabel:Quitter`,
      cancelLabel: $localize`:@@admin.project.unsaved.keepEditing:Continuer la modification`,
      tone: 'danger',
    });
    return accepted && !this.store.writing();
  }

  /**
   * Method beforeUnload
   *
   * @description
   * Requests the browser's native exit warning while a draft or accepted write needs protection.
   *
   * @param {BeforeUnloadEvent} event - Browser document exit event.
   */
  protected beforeUnload(event: BeforeUnloadEvent): void {
    if (this.dirty() || this.store.writing()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  /**
   * Method reload
   * @method reload
   *
   * @description
   * Loads the project; a successful answer resets the form and clears the conflict.
   *
   * @returns {Promise<void>} Completion after the load attempt.
   */
  protected async reload(): Promise<void> {
    const id: string | undefined = this.id();
    if (this.store.writing() || id === undefined) return;
    const project: AdminProject | null = await this.store.loadOne(id);
    if (project && id === this.id()) {
      this.store.resetWriteState();
      this.project.set(project);
    }
  }

  /**
   * Method retry
   * @method retry
   *
   * @description
   * Loads the project again after a failure. The button pressed leaves with its alert: the focus goes to that of the
   * next one, else to the form.
   *
   * @returns {Promise<void>} Completion after the load attempt.
   */
  protected async retry(): Promise<void> {
    await this.reload();
    restoreFocus(
      this.host,
      'ui-form-alerts button, ui-form-alerts a, content-project-form form',
      this.injector,
    );
  }

  /**
   * Method cancel
   * @method cancel
   *
   * @description
   * After the form dropped its changes: reloads the project, or leaves the creation page.
   *
   * @returns {Promise<void>} Completion after the reload or the navigation.
   */
  protected async cancel(): Promise<void> {
    if (this.creating()) {
      await this.router.navigate(['..'], { relativeTo: this.route });
      return;
    }
    await this.reload();
  }

  /**
   * Method shortcut
   * @method shortcut
   *
   * @description
   * Submits the form on Ctrl+S / Cmd+S instead of the browser's "save page", when there is something
   * to save and no dialog is open; the « Propriétés » sheet holds fields of the form and does not count.
   *
   * @param {Event} event - Keyboard event of the shortcut.
   */
  protected shortcut(event: Event): void {
    event.preventDefault();
    if (modalOpen(this.document, this.propertiesSheet?.overlayRef.overlayElement)) return;
    const form: ProjectFormComponent | undefined = this.form();
    if (form && (form.dirty() || this.creating())) form.submit();
  }

  /**
   * Method save
   * @method save
   *
   * @description
   * Saves validated form values; the answer replaces the project, which resets the form to it, and the
   * save bar confirms it. A toast reports a failure.
   *
   * @param {ProjectFormValues} values - Values emitted by the form.
   *
   * @returns {Promise<void>} Completion after the save response.
   */
  protected async save(values: ProjectFormValues): Promise<void> {
    if (this.creating()) {
      await this.create(values);
      return;
    }
    const project: AdminProject | null = this.project();
    // The fields are disabled while a write is running: the answer then replaces the values without loss.
    if (!project || this.store.writing()) {
      return;
    }
    const saved: AdminProject | null = await this.store.save(project, values);
    if (saved) {
      this.project.set(saved);
    } else {
      this.reportFailure();
    }
  }

  /**
   * Method create
   * @method create
   *
   * @description
   * Adds the project as a draft, then gives the page its address: the form stays, with the focus and the caret.
   *
   * @param {ProjectFormValues} values - Submitted form values.
   * @returns {Promise<void>} Completion after the request and the navigation.
   */
  private async create(values: ProjectFormValues): Promise<void> {
    if (this.store.writing()) return;
    const created: AdminProject | null = await this.store.create(values);
    if (!created) {
      this.reportFailure();
      return;
    }
    this.toasts.success(
      $localize`:@@admin.project.toast.created:«\u00a0${created.title.fr}:title:\u00a0» créé (brouillon).`,
    );
    this.project.set(created);
    this.leaving = true;
    await this.router.navigate(['..', created.id], {
      relativeTo: this.route,
      replaceUrl: true,
      scroll: 'manual',
    });
    this.leaving = false;
  }

  /**
   * Method duplicate
   * @method duplicate
   *
   * @description
   * Copies the stored article into a new draft and opens it here, in the place of this one.
   *
   * @returns {Promise<void>} Completion after the navigation, or after the report of a failure.
   */
  protected async duplicate(): Promise<void> {
    const project: AdminProject | null = this.project();
    if (!project || this.dirty() || this.store.writing()) return;
    const copy: AdminProject | null = await this.store.duplicate(project);
    if (!copy) {
      this.reportFailure();
      return;
    }
    this.toasts.success($localize`:@@admin.articles.toast.copied:Copie créée, en brouillon.`);
    await this.router.navigate(['..', copy.id], { relativeTo: this.route });
  }

  /**
   * Method remove
   * @method remove
   *
   * @description
   * Deletes the draft once confirmed, unsaved changes included, and returns to the list in the place of the editor:
   * the way back must not lead to an article that is gone.
   *
   * @param {HTMLElement} trigger - Menu button, which takes the focus back from the confirmation.
   *
   * @returns {Promise<void>} Completion after cancellation, the navigation or the report of a failure.
   */
  protected async remove(trigger: HTMLElement): Promise<void> {
    const project: AdminProject | null = this.project();
    if (!project || this.store.writing()) return;
    const confirmed: boolean = await this.confirmations.confirm({
      ...deletionConfirmation(project),
      // The menu item that opened the dialog is gone.
      restoreFocus: trigger,
    });
    if (!confirmed) return;
    if (!(await this.store.remove(project))) {
      this.reportFailure();
      return;
    }
    this.toasts.success(deletedMessage(project));
    this.leaving = true;
    await this.router.navigate(['..'], { relativeTo: this.route, replaceUrl: true });
  }

  /**
   * Method togglePublication
   * @method togglePublication
   *
   * @description
   * Publishes the project, or unpublishes it once confirmed, while the form is clean, then toasts the
   * outcome.
   *
   * @returns {Promise<void>} Completion after the publication request.
   */
  protected async togglePublication(): Promise<void> {
    const project: AdminProject | null = this.project();
    if (!project || this.dirty()) {
      return;
    }
    if (
      project.status === 'published' &&
      !(await this.confirmations.confirm({
        title: $localize`:@@admin.projects.unpublish.confirmTitle:Dépublier «\u00a0${project.title.fr}:title:\u00a0»\u00a0?`,
        description: $localize`:@@admin.projects.unpublish.consequence:L’article repasse en brouillon et disparaît du site public.`,
        confirmLabel: $localize`:@@admin.projects.action.unpublish:Dépublier`,
        tone: 'danger',
      }))
    ) {
      return;
    }
    const updated: AdminProject | null =
      project.status === 'published'
        ? await this.store.unpublish(project)
        : await this.store.publish(project);
    if (updated) {
      this.project.set(updated);
      this.toasts.success(
        updated.status === 'published'
          ? $localize`:@@admin.project.toast.published:Publié.`
          : $localize`:@@admin.project.toast.unpublished:Retiré du site public.`,
        {
          description: withSiteRebuildNotice(),
        },
      );
    } else {
      this.reportFailure();
    }
  }

  /**
   * Method reportFailure
   *
   * @description
   * Toasts the readable message of a failed write; a version conflict is left to the inline alert,
   * which offers to reload, clear of the « Propriétés » sheet. An incomplete published project, which the form normally catches first,
   * and an article deleted elsewhere get their own explanation instead of the generic rejection.
   */
  private reportFailure(): void {
    const error:
      | {
          readonly message: string;
          readonly code: string | null;
          readonly status: number | null;
          readonly details?: readonly string[];
        }
      | null
      | undefined = this.store.writeError();
    if (this.store.conflict()) this.closeProperties();
    if (!error || this.store.conflict()) return;
    // CONTENT_ADMIN_ERROR_CODES.incomplete: the browser imports no value from the contracts (D10).
    if (error.code === 'content.project-incomplete') {
      const incomplete: string = (error.details ?? []).map(missingLabel).join(', ');
      this.toasts.error(
        $localize`:@@admin.project.toast.incomplete:Un article publié doit rester complet.`,
        {
          description: incomplete
            ? $localize`:@@admin.project.toast.incompleteList:À compléter\u00a0: ${incomplete}:list:.`
            : $localize`:@@admin.project.toast.incompleteHint:Complétez les deux langues ou dépubliez l’article avant de retirer un texte.`,
        },
      );
      return;
    }
    if (error.status === 404) {
      this.toasts.error(
        $localize`:@@admin.project.toast.gone:L’article n’existe plus\u00a0: il a été supprimé entre-temps.`,
      );
      return;
    }
    this.toasts.error(error.message);
  }

  /**
   * Method followTitle
   * @method followTitle
   *
   * @description
   * Names the document after the project once it has loaded (« Movah — Projets — Administration »),
   * and after a missing project (« Projet introuvable — … »). The route's static title covers the
   * loading time and the other failures: the router sets it at the end of each navigation, which is why the title
   * follows the identifier too.
   */
  private followTitle(): void {
    const title: Title = inject<Title>(Title);
    effect((): void => {
      this.id();
      const current: AdminProject | null = this.project();
      if (this.creating()) {
        title.setTitle(
          $localize`:@@admin.article.create.documentTitle:Nouvel article — Articles — Administration`,
        );
        return;
      }
      const missing: boolean = !current && this.store.loadCallState().error?.status === 404;
      if (current || missing) {
        title.setTitle(
          current
            ? $localize`:@@admin.article.documentTitle:${current.title.fr}:article: — Articles — Administration`
            : $localize`:@@admin.article.notFound.documentTitle:Article introuvable — Articles — Administration`,
        );
      }
    });
  }

  /**
   * Method watchWidth
   * @method watchWidth
   *
   * @description
   * Follows the breakpoints of the properties sheet and of the header until the page is destroyed. The admin
   * renders in the browser only (D18); the optional calls cover environments without `matchMedia`.
   *
   * @param {DestroyRef} destroyRef - Lifetime of the page, which removes the listeners.
   */
  private watchWidth(destroyRef: DestroyRef): void {
    const breakpoints: readonly (readonly [string, WritableSignal<boolean>])[] = [
      [PROJECT_EDITOR_NARROW_QUERY, this.narrow],
      [PHONE_QUERY, this.phone],
    ];
    for (const [media, matches] of breakpoints) {
      const query: MediaQueryList | undefined = this.document.defaultView?.matchMedia?.(media);
      if (!query) continue;
      matches.set(query.matches);
      const listener: (event: MediaQueryListEvent) => void = (event: MediaQueryListEvent): void =>
        matches.set(event.matches);
      query.addEventListener('change', listener);
      destroyRef.onDestroy((): void => query.removeEventListener('change', listener));
    }
  }
  // #endregion
}

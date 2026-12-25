import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  LOCALE_ID,
  booleanAttribute,
  computed,
  inject,
  input,
  model,
  output,
  type InputSignal,
  type InputSignalWithTransform,
  type ModelSignal,
  type OutputEmitterRef,
  type Signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideCircleCheck,
  lucideCopy,
  lucideEllipsis,
  lucideExternalLink,
  lucideEye,
  lucideEyeOff,
  lucideFolderKanban,
  lucideGlobe,
  lucideImage,
  lucidePencil,
  lucideStar,
  lucideStarOff,
  lucideTrash2,
  lucideTriangleAlert,
} from '@ng-icons/lucide';
import type { AdminProject } from '@vfortin/content-web-data-access/admin';
import {
  BadgeDirective,
  ButtonDirective,
  DATA_TABLE_INITIAL_STATE,
  DataTableCellDirective,
  DataTableComponent,
  DataTableEmptyCellComponent,
  DataTableEmptyDirective,
  DropdownMenuContentDirective,
  DropdownMenuItemDirective,
  DropdownMenuSeparatorDirective,
  DropdownMenuTriggerDirective,
  EMPTY_IMPORTS,
  SelectionBarComponent,
  TooltipDirective,
  bindPunctuation,
  type DataTableColumn,
  type DataTableFacet,
  type DataTableFacetOption,
  type DataTableLabels,
  type DataTableSearchPredicate,
  type DataTableState,
} from '@vfortin/ui';
import { PROJECT_TABLE_COLUMNS } from '@internal/content-web-feature-admin/lib/constants/project-table-columns.constants';
import { PROJECT_TABLE_FACETS } from '@internal/content-web-feature-admin/lib/constants/project-table-facets.constants';
import { PROJECT_BULK_ACTIONS } from '@internal/content-web-feature-admin/lib/constants/project-bulk-actions.constants';
import type { ProjectBulkAction } from '@internal/content-web-feature-admin/lib/models/project-bulk-action/project-bulk-action.type';
import type { ProjectBulkRequest } from '@internal/content-web-feature-admin/lib/models/project-bulk-action/project-bulk-request.interface';
import { ProjectStatusComponent } from '@internal/content-web-feature-admin/lib/ui/components/project-status/project-status.component';
import {
  bulkTargets,
  projectCount,
} from '@internal/content-web-feature-admin/lib/utils/project-bulk/project-bulk.utils';
import { missingLabel } from '@internal/content-web-feature-admin/lib/utils/missing-label/missing-label.utils';
import { orderProjects } from '@internal/content-web-feature-admin/lib/utils/order-projects/order-projects.utils';
import { matchesProjectSearch } from '@internal/content-web-feature-admin/lib/utils/project-search/project-search.utils';
import { projectPublicPath } from '@internal/content-web-feature-admin/lib/utils/project-public-path/project-public-path.utils';
import { projectThumbnail } from '@internal/content-web-feature-admin/lib/utils/project-thumbnail/project-thumbnail.utils';
import {
  isSiteProject,
  siteOrder,
  type SiteOrder,
} from '@internal/content-web-feature-admin/lib/utils/site-order/site-order.utils';
import {
  localizedArticleCategory,
  localizedArticleTags,
} from '@internal/content-web-feature-admin/lib/utils/article-tags/article-tags.utils';

/**
 * Component ProjectListDataviewComponent
 * @class ProjectListDataviewComponent
 *
 * @description
 * Article table of the admin (D36, hairline rows of 60 px, edge to edge under the page header): cover thumbnail, title (a star when it is
 * featured) over its summary, category, status with « À compléter » while fields are missing, the first
 * tags, on a wide page the slug and the revision, and the "…" menu (edit, preview or public page, copy, publication,
 * home page, deletion of a draft). « Mis en avant » and « Complétude » are columns too, hidden until checked in « Colonnes ».
 * On a narrow page the status takes the place of the summary. Search, facets, sort and page live in the
 * bound `state`, which the page mirrors in the URL; the default order is the one of the site, as in the order view (the
 * articles, then the projects, by position). A row click opens the editor through `projectOpened`, the title link is the keyboard way in;
 * the requests of the menu leave through outputs: the page confirms and writes. Rows carry selection
 * checkboxes; while one is checked, the selection bar offers the bulk actions (each disabled when no
 * selected project is concerned) and `bulkRequested` hands the selection to the page.
 */
@Component({
  selector: 'content-project-list-dataview',
  imports: [
    BadgeDirective,
    ButtonDirective,
    DataTableCellDirective,
    DataTableEmptyCellComponent,
    DataTableComponent,
    DataTableEmptyDirective,
    DropdownMenuContentDirective,
    DropdownMenuItemDirective,
    DropdownMenuSeparatorDirective,
    DropdownMenuTriggerDirective,
    EMPTY_IMPORTS,
    NgIcon,
    ProjectStatusComponent,
    RouterLink,
    SelectionBarComponent,
    TooltipDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The table and its selection bar join the page's column: the bar's `mt-auto` takes it down.
  host: { class: 'contents' },
  templateUrl: './project-list-dataview.component.html',
})
export class ProjectListDataviewComponent {
  protected readonly collectionLabel: string = $localize`:@@admin.articles.title:Articles`;
  // #region Properties
  /**
   * Property projects
   * @readonly
   *
   * @description
   * Loaded projects, in any order.
   *
   * @type {InputSignal<readonly AdminProject[]>}
   */
  public readonly projects: InputSignal<readonly AdminProject[]> =
    input.required<readonly AdminProject[]>();

  /**
   * Property loading
   * @readonly
   *
   * @description
   * Whether the collection is loading; skeleton rows stand in until the first answer.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly loading: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property writing
   * @readonly
   *
   * @description
   * Whether a write is running; the items of the menus that write are disabled meanwhile.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly writing: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property state
   * @readonly
   *
   * @description
   * Search, facets, sort, page and columns of the table, bound two-way with the page.
   *
   * @type {ModelSignal<DataTableState>}
   */
  public readonly state: ModelSignal<DataTableState> =
    model<DataTableState>(DATA_TABLE_INITIAL_STATE);

  /**
   * Property returnFocus
   * @readonly
   *
   * @description
   * Where the focus goes when the selection bar closes and the row checkbox it came from is gone (an
   * active filter hides the changed row).
   *
   * @type {InputSignal<HTMLElement | null>}
   */
  public readonly returnFocus: InputSignal<HTMLElement | null> = input<HTMLElement | null>(null);

  /**
   * Property selection
   * @readonly
   *
   * @description
   * Selected projects, kept by the table within its search and facets and refreshed after a reload;
   * the page empties it after a bulk action.
   *
   * @type {ModelSignal<readonly AdminProject[]>}
   */
  public readonly selection: ModelSignal<readonly AdminProject[]> = model<readonly AdminProject[]>(
    [],
  );

  /**
   * Property bulkRequested
   * @readonly
   *
   * @description
   * Emits a bulk action chosen in the selection bar, with the whole selection.
   *
   * @type {OutputEmitterRef<ProjectBulkRequest>}
   */
  public readonly bulkRequested: OutputEmitterRef<ProjectBulkRequest> =
    output<ProjectBulkRequest>();

  /**
   * Property projectOpened
   * @readonly
   *
   * @description
   * Emits the project whose row was clicked or validated with Enter.
   *
   * @type {OutputEmitterRef<AdminProject>}
   */
  public readonly projectOpened: OutputEmitterRef<AdminProject> = output<AdminProject>();

  /**
   * Property publishRequested
   * @readonly
   *
   * @description
   * Emits the project whose "Publier" menu item was chosen (complete drafts only).
   *
   * @type {OutputEmitterRef<AdminProject>}
   */
  public readonly publishRequested: OutputEmitterRef<AdminProject> = output<AdminProject>();

  /**
   * Property unpublishRequested
   * @readonly
   *
   * @description
   * Emits the project whose "Dépublier" menu item was chosen, before any confirmation.
   *
   * @type {OutputEmitterRef<AdminProject>}
   */
  public readonly unpublishRequested: OutputEmitterRef<AdminProject> = output<AdminProject>();

  /**
   * Property duplicateRequested
   * @readonly
   *
   * @description
   * Emits the project to copy into a new draft.
   *
   * @type {OutputEmitterRef<AdminProject>}
   */
  public readonly duplicateRequested: OutputEmitterRef<AdminProject> = output<AdminProject>();

  /**
   * Property featureRequested
   * @readonly
   *
   * @description
   * Emits the project to put forward on the home page, or no longer when it already is.
   *
   * @type {OutputEmitterRef<AdminProject>}
   */
  public readonly featureRequested: OutputEmitterRef<AdminProject> = output<AdminProject>();

  /**
   * Property deleteRequested
   * @readonly
   *
   * @description
   * Emits the draft whose "Supprimer" menu item was chosen, before any confirmation.
   *
   * @type {OutputEmitterRef<AdminProject>}
   */
  public readonly deleteRequested: OutputEmitterRef<AdminProject> = output<AdminProject>();

  /**
   * Property rows
   * @readonly
   *
   * @description
   * Publications in the order of the site, kept while no column is sorted.
   *
   * @type {Signal<AdminProject[]>}
   */
  protected readonly rows: Signal<AdminProject[]> = computed<AdminProject[]>((): AdminProject[] => {
    const { articles, projects }: SiteOrder = siteOrder(orderProjects(this.projects()));
    return [...articles, ...projects];
  });

  /**
   * Property columns
   * @readonly
   *
   * @description
   * Table columns.
   *
   * @type {readonly DataTableColumn<AdminProject>[]}
   */
  protected readonly columns: readonly DataTableColumn<AdminProject>[] = PROJECT_TABLE_COLUMNS;

  /**
   * Property facets
   * @readonly
   *
   * @description
   * Status, home-page, completeness and dynamically labelled tag filters.
   *
   * @type {readonly DataTableFacet<AdminProject>[]}
   */
  protected readonly facets: Signal<readonly DataTableFacet<AdminProject>[]> = computed(() => {
    const labels: Map<string, string> = new Map();
    for (const row of this.rows()) {
      for (const tag of this.tagsFor(row)) if (!labels.has(tag.key)) labels.set(tag.key, tag.label);
    }
    const options: DataTableFacetOption[] = [...labels].map(([value, label]) => ({ value, label }));
    options.sort((left, right) => left.label.localeCompare(right.label, this.localeId));
    const categories: Map<string, string> = new Map();
    for (const row of this.rows()) {
      const category: ReturnType<typeof localizedArticleCategory> = this.categoryFor(row);
      if (category && !categories.has(category.key)) categories.set(category.key, category.label);
    }
    const categoryOptions: DataTableFacetOption[] = [...categories].map(([value, label]) => ({
      value,
      label,
    }));
    categoryOptions.sort((left, right) => left.label.localeCompare(right.label, this.localeId));
    return PROJECT_TABLE_FACETS.map((facet) =>
      facet.id === 'tag'
        ? { ...facet, options }
        : facet.id === 'categorie'
          ? { ...facet, options: categoryOptions }
          : facet,
    );
  });

  /** Category of a row in the admin language, `null` without one. */
  protected categoryFor(project: AdminProject): ReturnType<typeof localizedArticleCategory> {
    return localizedArticleCategory(project, this.localeId.startsWith('en') ? 'en' : 'fr');
  }

  protected tagsFor(project: AdminProject): ReturnType<typeof localizedArticleTags> {
    return localizedArticleTags(project, this.localeId.startsWith('en') ? 'en' : 'fr');
  }

  protected additionalTagLabels(tags: ReturnType<typeof localizedArticleTags>): string {
    return tags
      .slice(2)
      .map((tag) => tag.label)
      .join(', ');
  }

  /**
   * Property search
   * @readonly
   *
   * @description
   * Every word in a title, the slug or a tag, accents ignored.
   *
   * @type {DataTableSearchPredicate<AdminProject>}
   */
  protected readonly search: DataTableSearchPredicate<AdminProject> = matchesProjectSearch;

  /**
   * Property pageSizes
   * @readonly
   *
   * @description
   * Page sizes offered in the footer.
   *
   * @type {readonly number[]}
   */
  protected readonly pageSizes: readonly number[] = [20, 50, 100];

  /**
   * Property labels
   * @readonly
   *
   * @description
   * Texts of this table that name articles, over the catalogue's localized defaults.
   *
   * @type {Partial<DataTableLabels>}
   */
  protected readonly labels: Partial<DataTableLabels> = {
    searchLabel: $localize`:@@admin.projects.table.searchLabel:Rechercher un article`,
    searchPlaceholder: $localize`:@@admin.projects.table.searchLabel:Rechercher un article`,
    noResults: $localize`:@@admin.projects.table.noResults:Aucun article trouvé`,
    noResultsHint: $localize`:@@admin.projects.table.noResultsHint:Aucun article ne correspond à la recherche ou aux filtres.`,
    loading: $localize`:@@admin.projects.table.loading:Chargement des articles…`,
    count: projectCount,
  };

  /**
   * Property bulkActions
   * @readonly
   *
   * @description
   * Buttons of the selection bar, in display order.
   *
   * @type {typeof PROJECT_BULK_ACTIONS}
   */
  protected readonly bulkActions: typeof PROJECT_BULK_ACTIONS = PROJECT_BULK_ACTIONS;

  /**
   * Property selectedCount
   * @readonly
   *
   * @description
   * Count of the selection bar, with a real plural (the `one` message takes the French singular,
   * for 0 and 1; the bar only shows from one selected project).
   *
   * @type {(count: number) => string}
   */
  protected readonly selectedCount: (count: number) => string = (count: number): string =>
    count < 2
      ? $localize`:@@admin.projects.selection.count.one:${count}:count: sélectionné`
      : $localize`:@@admin.projects.selection.count.other:${count}:count: sélectionnés`;

  /**
   * Property clearHint
   * @readonly
   *
   * @description
   * Key cap of the clear button's tooltip, named as the admin's keyboards print it.
   *
   * @type {readonly string[]}
   */
  protected readonly clearHint: readonly string[] = [
    $localize`:@@admin.projects.selection.escapeKey:Échap`,
  ];

  /**
   * Property isProject
   * @readonly
   *
   * @description
   * Tells the publications that the home page can show.
   */
  protected readonly isProject: typeof isSiteProject = isSiteProject;

  /**
   * Property bind
   * @readonly
   *
   * @description
   * Keeps the French punctuation with its word: a wrapped title never starts a line with its question mark.
   *
   * @type {typeof bindPunctuation}
   */
  protected readonly bind: typeof bindPunctuation = bindPunctuation;

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icons of the thumbnail placeholder, the featured star, the completeness badges, the empty
   * state and the row menu.
   */
  protected readonly icons: {
    readonly complete: typeof lucideCircleCheck;
    readonly duplicate: typeof lucideCopy;
    readonly edit: typeof lucidePencil;
    readonly empty: typeof lucideFolderKanban;
    readonly featured: typeof lucideStar;
    readonly image: typeof lucideImage;
    readonly missing: typeof lucideTriangleAlert;
    readonly more: typeof lucideEllipsis;
    readonly open: typeof lucideExternalLink;
    readonly preview: typeof lucideEye;
    readonly publish: typeof lucideGlobe;
    readonly remove: typeof lucideTrash2;
    readonly unfeature: typeof lucideStarOff;
    readonly unpublish: typeof lucideEyeOff;
  } = {
    complete: lucideCircleCheck,
    duplicate: lucideCopy,
    edit: lucidePencil,
    empty: lucideFolderKanban,
    featured: lucideStar,
    image: lucideImage,
    missing: lucideTriangleAlert,
    more: lucideEllipsis,
    open: lucideExternalLink,
    preview: lucideEye,
    publish: lucideGlobe,
    remove: lucideTrash2,
    unfeature: lucideStarOff,
    unpublish: lucideEyeOff,
  } as const;

  /**
   * Property host
   * @readonly
   *
   * @description
   * Host element, searched for a row's menu button.
   *
   * @type {HTMLElement}
   */
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property localeId
   * @readonly
   *
   * @description
   * Locale of the running build, which picks the public page the row menu opens.
   *
   * @type {string}
   */
  private readonly localeId: string = inject<string>(LOCALE_ID);
  // #endregion

  // #region Methods
  /**
   * Method actionsTrigger
   * @method actionsTrigger
   *
   * @description
   * "…" button of a project's row, where a dialog opened from that row's menu returns the focus: the
   * menu item focused at opening no longer exists once the dialog closes.
   *
   * @param {AdminProject} project - Project of the row.
   *
   * @returns {HTMLButtonElement | null} The button, `null` when the row is not rendered.
   */
  public actionsTrigger(project: AdminProject): HTMLButtonElement | null {
    const buttons: HTMLButtonElement[] = Array.from(
      this.host.querySelectorAll<HTMLButtonElement>('button[data-entry-actions]'),
    );
    return (
      buttons.find(
        (button: HTMLButtonElement): boolean => button.dataset['entryActions'] === project.id,
      ) ?? null
    );
  }

  /**
   * Method key
   * @method key
   *
   * @description
   * Row identity of a project.
   *
   * @param {AdminProject} project - Row.
   *
   * @returns {string} Project id.
   */
  protected key(project: AdminProject): string {
    return project.id;
  }

  /**
   * Method name
   * @method name
   *
   * @description
   * Name of a project in its selection checkbox label ("Sélectionner Orbite").
   *
   * @param {AdminProject} project - Row.
   *
   * @returns {string} French title.
   */
  protected name(project: AdminProject): string {
    return project.title.fr;
  }

  /**
   * Method eligible
   * @method eligible
   *
   * @description
   * Number of selected projects a bulk action applies to.
   *
   * @param {ProjectBulkAction} action - Bulk action.
   *
   * @returns {number} Eligible count.
   */
  protected eligible(action: ProjectBulkAction): number {
    return bulkTargets(action, this.selection()).length;
  }

  /**
   * Method thumbnail
   * @method thumbnail
   *
   * @description
   * Cover file shown in the row's thumbnail.
   *
   * @param {AdminProject} project - Project of the row.
   *
   * @returns {string | null} URL, or `null` for the placeholder.
   */
  protected thumbnail(project: AdminProject): string | null {
    return projectThumbnail(project);
  }

  /**
   * Method detail
   * @method detail
   *
   * @description
   * Second line under the title: the French summary, else the category.
   *
   * @param {AdminProject} project - Project of the row.
   *
   * @returns {string} The text, empty with neither.
   */
  protected detail(project: AdminProject): string {
    return project.summary.fr.trim() || (this.categoryFor(project)?.label ?? '');
  }

  /**
   * Method missingText
   * @method missingText
   *
   * @description
   * Readable list of the fields to complete before publication, for the tooltips.
   *
   * @param {AdminProject} project - Project of the row.
   *
   * @returns {string} Comma-separated readable labels, empty for a complete project.
   */
  protected missingText(project: AdminProject): string {
    return project.missing.map(missingLabel).join(', ');
  }

  /**
   * Method actionsLabel
   * @method actionsLabel
   *
   * @description
   * Accessible name of a row's "…" button, naming the project by its French title.
   *
   * @param {AdminProject} project - Project of the row.
   *
   * @returns {string} The name.
   */
  protected actionsLabel(project: AdminProject): string {
    return $localize`:@@admin.projects.row.actionsLabel:Actions pour «\u00a0${project.title.fr}:title:\u00a0»`;
  }

  /**
   * Method publicPath
   * @method publicPath
   *
   * @description
   * Public page of a published project, in the admin's language.
   *
   * @param {AdminProject} project - Project of the row.
   *
   * @returns {string} Root-relative path.
   */
  protected publicPath(project: AdminProject): string {
    return projectPublicPath(project.slug, this.localeId);
  }
  // #endregion
}

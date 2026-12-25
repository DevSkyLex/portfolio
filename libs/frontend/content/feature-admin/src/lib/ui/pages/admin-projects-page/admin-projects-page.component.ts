import { Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink, type ParamMap } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowUpDown, lucidePlus } from '@ng-icons/lucide';
import { type AdminProject, AdminProjectsStore } from '@vfortin/content-web-data-access/admin';
import {
  ButtonDirective,
  ConfirmDialogService,
  DATA_TABLE_INITIAL_STATE,
  type DataTableState,
  FormAlertsComponent,
  PAGE_HEADER_IMPORTS,
  restoreFocus,
  type SortableMove,
  ToastService,
} from '@vfortin/ui';
import { PROJECT_BULK_TEXTS } from '@internal/content-web-feature-admin/lib/constants/project-bulk-texts.constants';
import { PROJECT_TABLE_PAGE_SIZE } from '@internal/content-web-feature-admin/lib/constants/project-table-page-size.constants';
import type { ProjectBulkAction } from '@internal/content-web-feature-admin/lib/models/project-bulk-action/project-bulk-action.type';
import type { ProjectBulkRequest } from '@internal/content-web-feature-admin/lib/models/project-bulk-action/project-bulk-request.interface';
import type { ProjectBulkTexts } from '@internal/content-web-feature-admin/lib/models/project-bulk-action/project-bulk-texts.interface';
import { ProjectListDataviewComponent } from '@internal/content-web-feature-admin/lib/ui/dataviews/project-list-dataview/project-list-dataview.component';
import { ProjectOrderDataviewComponent } from '@internal/content-web-feature-admin/lib/ui/dataviews/project-order-dataview/project-order-dataview.component';
import {
  deletedMessage,
  deletionConfirmation,
} from '@internal/content-web-feature-admin/lib/utils/article-deletion/article-deletion.utils';
import { keepRowFocus } from '@internal/content-web-feature-admin/lib/utils/keep-row-focus/keep-row-focus.utils';
import {
  projectTableQuery,
  projectTableState,
} from '@internal/content-web-feature-admin/lib/utils/project-table-query/project-table-query.utils';
import { visibleProjectCount } from '@internal/content-web-feature-admin/lib/utils/visible-project-count/visible-project-count.utils';
import {
  bulkTargets,
  changesPublicSite,
  projectCount,
} from '@internal/content-web-feature-admin/lib/utils/project-bulk/project-bulk.utils';
import { changesSiteOrder } from '@internal/content-web-feature-admin/lib/utils/site-order/site-order.utils';
import { withSiteRebuildNotice } from '@internal/content-web-feature-admin/lib/utils/site-rebuild/site-rebuild.utils';

/**
 * Component AdminProjectsPageComponent
 * @class AdminProjectsPageComponent
 *
 * @description
 * Project list route: loads the collection into the project table, mirrors the table's search, facets,
 * sort and page in the query parameters (replacing the history entry, so that a reload and the way back
 * from the editor restore them), counts the kept projects in the title ("N sur M" while filtered), opens
 * the editor of an activated row, confirms unpublication (focus back on the row's menu button, or on the
 * next row's when an active filter hides the changed one) and toasts each request's outcome; after a version conflict it reloads the list and warns. A bulk action of
 * the selection bar keeps the eligible selected projects, confirms once when it changes the public
 * site, writes them one after the other (each with `If-Match` on its latest version), toasts the count
 * (a partial failure as a warning) and empties the selection, or keeps the failed projects selected.
 * A write that changes the public site carries the update notice in its result toast, once per action.
 * `?view=order` replaces the table by the publications to sort, each move being stored at once (D62); a copy opens
 * in the editor. A list that cannot be read says so and offers to retry, where an empty one offers the creation.
 */
@Component({
  selector: 'content-admin-projects-page',
  imports: [
    ButtonDirective,
    FormAlertsComponent,
    NgIcon,
    PAGE_HEADER_IMPORTS,
    ProjectListDataviewComponent,
    ProjectOrderDataviewComponent,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Fills the layout's main column, so that the table's selection bar rests at the bottom of the window.
  host: { class: 'flex flex-auto flex-col' },
  providers: [AdminProjectsStore],
  templateUrl: './admin-projects-page.component.html',
})
export class AdminProjectsPageComponent {
  protected readonly collectionLabel: string = $localize`:@@admin.articles.title:Articles`;
  // #region Properties
  /**
   * Property store
   * @readonly
   *
   * @description
   * Page-scoped project state and commands, released with this route component.
   *
   * @type {InstanceType<typeof AdminProjectsStore>}
   */
  protected readonly store: InstanceType<typeof AdminProjectsStore> =
    inject<InstanceType<typeof AdminProjectsStore>>(AdminProjectsStore);

  /**
   * Property route
   * @readonly
   *
   * @description
   * List route whose query parameters hold the table state.
   *
   * @type {ActivatedRoute}
   */
  private readonly route: ActivatedRoute = inject<ActivatedRoute>(ActivatedRoute);

  /**
   * Property router
   * @readonly
   *
   * @description
   * Writes the table state to the URL and opens the editor.
   *
   * @type {Router}
   */
  private readonly router: Router = inject<Router>(Router);

  /**
   * Property location
   * @readonly
   *
   * @description
   * Goes back from the order to the list it was opened from.
   *
   * @type {Location}
   */
  private readonly location: Location = inject<Location>(Location);

  /**
   * Property orderRequested
   * @readonly
   *
   * @description
   * Whether the address asks for the order (`?view=order`).
   *
   * @type {WritableSignal<boolean>}
   */
  private readonly orderRequested: WritableSignal<boolean> = signal<boolean>(
    this.route.snapshot.queryParamMap.get('view') === 'order',
  );

  /**
   * Property openedHere
   *
   * @description
   * Whether the order was opened from this list, whose history entry is then the previous one.
   */
  private openedHere: boolean = false;

  /**
   * Property tableState
   * @readonly
   *
   * @description
   * Search, facets, sort, page and columns of the project table, first read from the URL.
   *
   * @type {WritableSignal<DataTableState>}
   */
  protected readonly tableState: WritableSignal<DataTableState> = signal<DataTableState>(
    projectTableState(this.route.snapshot.queryParamMap, {
      ...DATA_TABLE_INITIAL_STATE,
      pageSize: PROJECT_TABLE_PAGE_SIZE,
    }),
  );

  /**
   * Property selection
   * @readonly
   *
   * @description
   * Projects checked in the table.
   *
   * @type {WritableSignal<readonly AdminProject[]>}
   */
  protected readonly selection: WritableSignal<readonly AdminProject[]> = signal<
    readonly AdminProject[]
  >([]);

  /**
   * Property bulkRunning
   * @readonly
   *
   * @description
   * Whether a bulk action is writing; between two of its requests the store is briefly idle.
   *
   * @type {WritableSignal<boolean>}
   */
  protected readonly bulkRunning: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property loadFailed
   * @readonly
   *
   * @description
   * Whether the last load failed.
   *
   * @type {Signal<boolean>}
   */
  protected readonly loadFailed: Signal<boolean> = computed<boolean>(
    (): boolean => this.store.loadCallState().status === 'error',
  );

  /**
   * Property sortable
   * @readonly
   *
   * @description
   * Whether there is an order to change: from two publications up.
   *
   * @type {Signal<boolean>}
   */
  protected readonly sortable: Signal<boolean> = computed<boolean>(
    (): boolean => this.store.projects().length > 1,
  );

  /**
   * Property ordering
   * @readonly
   *
   * @description
   * Whether the page shows the order instead of the table.
   *
   * @type {Signal<boolean>}
   */
  protected readonly ordering: Signal<boolean> = computed<boolean>(
    (): boolean => this.orderRequested() && (this.sortable() || this.store.loading()),
  );

  /**
   * Property shownCount
   * @readonly
   *
   * @description
   * Projects kept by the table's search and facets, shown as "N sur M" in the title; `null` while
   * nothing narrows the list.
   *
   * @type {Signal<number | null>}
   */
  protected readonly shownCount: Signal<number | null> = computed<number | null>(
    (): number | null => visibleProjectCount(this.store.projects(), this.tableState()),
  );

  /**
   * Property countLabel
   * @readonly
   *
   * @description
   * Visible count beside the title: "N sur M" while the table narrows the list, else the total; the
   * noun after it is read by screen readers only.
   *
   * @type {Signal<string>}
   */
  protected readonly countLabel: Signal<string> = computed<string>((): string => {
    const total: number = this.store.projects().length;
    const shown: number | null = this.shownCount();
    return shown === null
      ? String(total)
      : $localize`:@@admin.projects.count.filtered:${shown}:shown: sur ${total}:total:`;
  });

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icons of the header.
   */
  protected readonly icons: {
    readonly create: typeof lucidePlus;
    readonly reorder: typeof lucideArrowUpDown;
  } = {
    create: lucidePlus,
    reorder: lucideArrowUpDown,
  } as const;

  /**
   * Property dataview
   * @readonly
   *
   * @description
   * Project table, asked to focus a row's menu button again after a confirmation.
   *
   * @type {Signal<ProjectListDataviewComponent | undefined>}
   */
  private readonly dataview: Signal<ProjectListDataviewComponent | undefined> = viewChild<
    ProjectListDataviewComponent | undefined
  >(ProjectListDataviewComponent);

  /**
   * Property orderDataview
   * @readonly
   *
   * @description
   * Publications to sort, asked to focus a grip again after a refused move.
   *
   * @type {Signal<ProjectOrderDataviewComponent | undefined>}
   */
  private readonly orderDataview: Signal<ProjectOrderDataviewComponent | undefined> = viewChild<
    ProjectOrderDataviewComponent | undefined
  >(ProjectOrderDataviewComponent);

  /**
   * Property viewStart
   * @readonly
   *
   * @description
   * Element that takes the focus once the view has changed: the title of the order, or the button that opened it.
   *
   * @type {Signal<ElementRef<HTMLElement> | undefined>}
   */
  private readonly viewStart: Signal<ElementRef<HTMLElement> | undefined> = viewChild<
    unknown,
    ElementRef<HTMLElement>
  >('viewStart', { read: ElementRef });

  /**
   * Property createLink
   * @readonly
   *
   * @description
   * Creation link, focused when a filter leaves no row after a write or hides those of a bulk action.
   *
   * @type {Signal<ElementRef<HTMLElement> | undefined>}
   */
  protected readonly createLink: Signal<ElementRef<HTMLElement> | undefined> = viewChild<
    unknown,
    ElementRef<HTMLElement>
  >('createLink', { read: ElementRef });

  /**
   * Property host
   * @readonly
   *
   * @description
   * Host element, whose rows are searched for the next focus.
   *
   * @type {HTMLElement}
   */
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Injector of the focus moves after a row has left the list.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);

  /**
   * Property destroyRef
   * @readonly
   *
   * @description
   * Tells whether the page was left while a request was running.
   *
   * @type {DestroyRef}
   */
  private readonly destroyRef: DestroyRef = inject<DestroyRef>(DestroyRef);

  /**
   * Property confirmations
   * @readonly
   *
   * @description
   * Asks before unpublishing and before deleting.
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
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Follows the query parameters (back, forward, links) and starts loading the project collection.
   */
  public constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params: ParamMap): void => {
      const next: DataTableState = projectTableState(params, this.tableState());
      // The URL written by `changeState` comes back here: keep the state as it is.
      if (!this.sameQuery(next, this.tableState())) this.tableState.set(next);
      this.showView(params.get('view') === 'order');
    });
    void this.load();
  }
  // #endregion

  // #region Methods
  /**
   * Method changeState
   * @method changeState
   *
   * @description
   * Keeps a table change and writes it to the query parameters, replacing the history entry.
   *
   * @param {DataTableState} state - New table state.
   */
  protected changeState(state: DataTableState): void {
    const previous: DataTableState = this.tableState();
    this.tableState.set(state);
    if (this.sameQuery(state, previous)) return;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: projectTableQuery(state),
      replaceUrl: true,
    });
  }

  /**
   * Method open
   * @method open
   *
   * @description
   * Opens the editor of an activated row.
   *
   * @param {AdminProject} project - Project of the row.
   */
  protected open(project: AdminProject): void {
    void this.router.navigate([project.id], { relativeTo: this.route });
  }

  /**
   * Method openOrder
   * @method openOrder
   *
   * @description
   * Shows the order over the list, as a step of the history: the way back closes it and finds the filters again.
   *
   * @returns {Promise<void>} Completion after the navigation.
   */
  protected async openOrder(): Promise<void> {
    this.openedHere = await this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { view: 'order' },
      queryParamsHandling: 'merge',
    });
  }

  /**
   * Method closeOrder
   * @method closeOrder
   *
   * @description
   * Shows the list again: goes back to it when the order was opened from it, takes its place in the history when the
   * address was opened directly.
   *
   * @returns {void}
   */
  protected closeOrder(): void {
    if (this.openedHere) {
      // At once: a second click before the way back would leave the list.
      this.openedHere = false;
      this.location.back();
      return;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { view: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  /**
   * Method move
   * @method move
   *
   * @description
   * Stores a move of the order; a conflict reads the list again and warns, another failure is toasted. The refusal
   * puts the row back: after a keyboard move its grip takes the focus again, at once and after the reload.
   *
   * @param {SortableMove} move - Places in the complete list.
   *
   * @returns {Promise<void>} Completion after the request and any reload.
   */
  protected async move(move: SortableMove): Promise<void> {
    const before: readonly AdminProject[] = this.store.projects();
    const moved: AdminProject | undefined = before[move.previousIndex];
    const keepFocus = (): void => {
      if (move.keyboard && moved) this.orderDataview()?.focusHandle(moved);
    };
    if (await this.store.move(move.previousIndex, move.currentIndex)) {
      this.toasts.success(
        $localize`:@@admin.articles.toast.moved:Ordre enregistré.`,
        changesSiteOrder(before, this.store.projects())
          ? { description: withSiteRebuildNotice() }
          : {},
      );
    } else if (this.store.writeCallState().status === 'error') {
      keepFocus();
      await this.reportFailure(
        $localize`:@@admin.articles.toast.listChanged:La liste a été modifiée entre-temps\u00a0: elle a été rechargée, recommencez.`,
      );
      keepFocus();
    }
  }

  /**
   * Method duplicate
   * @method duplicate
   *
   * @description
   * Copies a publication into a new draft and opens it in the editor.
   *
   * @param {AdminProject} project - Publication to copy.
   *
   * @returns {Promise<void>} Completion after the navigation, or after the report of a failure.
   */
  protected async duplicate(project: AdminProject): Promise<void> {
    const keepFocus: () => void = this.keepFocus(this.dataview()?.actionsTrigger(project) ?? null);
    const copy: AdminProject | null = await this.store.duplicate(project);
    if (!copy) {
      await this.reportFailure();
      keepFocus();
      return;
    }
    this.toasts.success($localize`:@@admin.articles.toast.copied:Copie créée, en brouillon.`);
    // Gone elsewhere meanwhile: the copy waits in the list.
    if (!this.destroyRef.destroyed) this.open(copy);
  }

  /**
   * Method feature
   * @method feature
   *
   * @description
   * Puts a project forward on the home page, or no longer when it already is.
   *
   * @param {AdminProject} project - Project of the row.
   *
   * @returns {Promise<void>} Completion after the write and any conflict reload.
   */
  protected async feature(project: AdminProject): Promise<void> {
    const keepFocus: () => void = this.keepFocus(this.dataview()?.actionsTrigger(project) ?? null);
    const written: AdminProject | null = await this.store.feature(project, !project.featured);
    if (written) {
      this.toasts.success(
        written.featured
          ? $localize`:@@admin.articles.toast.featured:«\u00a0${project.title.fr}:title:\u00a0» mis en avant.`
          : $localize`:@@admin.articles.toast.unfeatured:«\u00a0${project.title.fr}:title:\u00a0» n’est plus mis en avant.`,
        project.status === 'published' ? { description: withSiteRebuildNotice() } : {},
      );
    } else {
      await this.reportFailure();
    }
    keepFocus();
  }

  /**
   * Method remove
   * @method remove
   *
   * @description
   * Deletes a draft once confirmed (danger tone); the focus goes to the row that takes its place.
   *
   * @param {AdminProject} project - Draft of the row.
   *
   * @returns {Promise<void>} Completion after cancellation, or after the write and any reload.
   */
  protected async remove(project: AdminProject): Promise<void> {
    const trigger: HTMLButtonElement | null = this.dataview()?.actionsTrigger(project) ?? null;
    // The catalogue's localized « Annuler » cancels.
    const confirmed: boolean = await this.confirmations.confirm({
      ...deletionConfirmation(project),
      // The menu item that opened the dialog is gone: its row's menu button takes the focus back.
      restoreFocus: trigger,
    });
    if (!confirmed) return;
    const keepFocus: () => void = this.keepFocus(trigger);
    if (await this.store.remove(project)) {
      this.selection.update((selected: readonly AdminProject[]): readonly AdminProject[] =>
        selected.filter(({ id }: AdminProject): boolean => id !== project.id),
      );
      this.toasts.success(deletedMessage(project));
    } else {
      await this.reportFailure();
    }
    keepFocus();
  }

  /**
   * Method publish
   * @method publish
   *
   * @description
   * Publishes the project and toasts the outcome; a version conflict reloads the collection.
   *
   * @param {AdminProject} project - Row selected for publication.
   *
   * @returns {Promise<void>} Completion after the write and any conflict reload.
   */
  protected async publish(project: AdminProject): Promise<void> {
    const keepFocus: () => void = this.keepFocus(this.dataview()?.actionsTrigger(project) ?? null);
    if (await this.store.publish(project)) {
      this.toasts.success(
        $localize`:@@admin.projects.toast.published:«\u00a0${project.title.fr}:title:\u00a0» publié.`,
        { description: withSiteRebuildNotice() },
      );
    } else {
      await this.reportFailure();
    }
    keepFocus();
  }

  /**
   * Method unpublish
   * @method unpublish
   *
   * @description
   * Confirms (danger tone), unpublishes the project and toasts the outcome; a version conflict reloads
   * the collection.
   *
   * @param {AdminProject} project - Row selected for unpublication.
   *
   * @returns {Promise<void>} Completion after cancellation, or after the write and any conflict reload.
   */
  protected async unpublish(project: AdminProject): Promise<void> {
    const trigger: HTMLButtonElement | null = this.dataview()?.actionsTrigger(project) ?? null;
    // The catalogue's localized « Annuler » cancels.
    const confirmed: boolean = await this.confirmations.confirm({
      title: $localize`:@@admin.projects.unpublish.confirmTitle:Dépublier «\u00a0${project.title.fr}:title:\u00a0»\u00a0?`,
      description: $localize`:@@admin.projects.unpublish.consequence:L’article repasse en brouillon et disparaît du site public.`,
      confirmLabel: $localize`:@@admin.projects.action.unpublish:Dépublier`,
      tone: 'danger',
      // The menu item that opened the dialog is gone: its row's menu button takes the focus back.
      restoreFocus: trigger,
    });
    if (!confirmed) {
      return;
    }
    const keepFocus: () => void = this.keepFocus(trigger);
    if (await this.store.unpublish(project)) {
      this.toasts.success(
        $localize`:@@admin.projects.toast.unpublished:«\u00a0${project.title.fr}:title:\u00a0» retiré du site public.`,
        { description: withSiteRebuildNotice() },
      );
    } else {
      await this.reportFailure();
    }
    keepFocus();
  }

  /**
   * Method bulk
   * @method bulk
   *
   * @description
   * Runs a bulk action on the eligible selected projects, one request after the other, then toasts
   * the outcome; a version conflict reloads the list.
   *
   * @param {ProjectBulkRequest} request - Action and selection from the selection bar.
   *
   * @returns {Promise<void>} Completion after cancellation, or after the writes and any reload.
   */
  protected async bulk(request: ProjectBulkRequest): Promise<void> {
    if (this.bulkRunning() || this.store.writing()) return;
    const targets: AdminProject[] = bulkTargets(request.action, request.projects);
    if (targets.length === 0) return;
    const texts: ProjectBulkTexts = PROJECT_BULK_TEXTS[request.action];
    const publicChange: boolean = changesPublicSite(request.action, targets);
    if (publicChange) {
      const skipped: number = request.projects.length - targets.length;
      const subject: string =
        targets.length === 1
          ? $localize`:@@admin.projects.subject.title:«\u00a0${targets[0]?.title.fr}:title:\u00a0»`
          : projectCount(targets.length);
      // The catalogue's localized « Annuler » cancels.
      const confirmed: boolean = await this.confirmations.confirm({
        title: texts.confirmTitle(subject),
        description:
          skipped > 0
            ? `${texts.confirmDescription} ${this.skippedText(skipped)}`
            : texts.confirmDescription,
        confirmLabel: texts.confirmLabel,
        tone: texts.tone,
      });
      if (!confirmed) return;
    }
    this.bulkRunning.set(true);
    const failed: AdminProject[] = [];
    let conflict: boolean = false;
    let message: string | null = null;
    try {
      for (const target of targets) {
        // The latest loaded version: an earlier write of this run may have replaced it.
        const current: AdminProject =
          this.store.projects().find((p: AdminProject): boolean => p.id === target.id) ?? target;
        if (await this.write(request.action, current)) continue;
        failed.push(current);
        if (this.store.conflict()) conflict = true;
        else message ??= this.store.writeError()?.message ?? null;
      }
    } finally {
      this.bulkRunning.set(false);
    }
    const kept: Set<string> = new Set(failed.map((p: AdminProject): string => p.id));
    // Only the projects actually written change the public site (a featured draft does not).
    const siteChanged: boolean = changesPublicSite(
      request.action,
      targets.filter((p: AdminProject): boolean => !kept.has(p.id)),
    );
    this.report(request.action, targets.length, failed.length, siteChanged, conflict, message);
    if (conflict) await this.load();
    this.selection.set(this.store.projects().filter((p: AdminProject): boolean => kept.has(p.id)));
    // A disabled button loses the focus: the bar that stays open for the failures gives it back.
    restoreFocus(
      this.host,
      `[data-bulk-action="${request.action}"]:not(:disabled), [data-slot="selection-bar-clear"]`,
      this.injector,
    );
  }

  /**
   * Method keepFocus
   *
   * @description
   * Reads the place of a row whose write may hide it, when a filter is active, and returns the step
   * that keeps the keyboard in the list.
   *
   * @param {HTMLButtonElement | null} trigger - Menu button of the row.
   *
   * @returns {() => void} Step to run after the write.
   */
  private keepFocus(trigger: HTMLButtonElement | null): () => void {
    return keepRowFocus(
      this.host,
      trigger,
      (): HTMLElement | undefined => this.createLink()?.nativeElement,
      this.injector,
    );
  }

  /**
   * Method skippedText
   *
   * @description
   * Sentence naming the selected projects an action leaves unchanged.
   *
   * @param {number} count - Ineligible selected projects.
   *
   * @returns {string} Localized sentence.
   */
  private skippedText(count: number): string {
    return count < 2
      ? $localize`:@@admin.projects.bulk.skipped.one:${count}:count: article sélectionné n’est pas concerné.`
      : $localize`:@@admin.projects.bulk.skipped.other:${count}:count: articles sélectionnés ne sont pas concernés.`;
  }

  /**
   * Method write
   *
   * @description
   * One request of a bulk action through the store.
   *
   * @param {ProjectBulkAction} action - Bulk action.
   * @param {AdminProject} project - Project in its latest loaded version.
   *
   * @returns {Promise<AdminProject | null>} Written project, or `null` on failure.
   */
  private write(action: ProjectBulkAction, project: AdminProject): Promise<AdminProject | null> {
    switch (action) {
      case 'publish':
        return this.store.publish(project);
      case 'unpublish':
        return this.store.unpublish(project);
      case 'feature':
        return this.store.feature(project, true);
      case 'unfeature':
        return this.store.feature(project, false);
    }
  }

  /**
   * Method report
   *
   * @description
   * Toasts a bulk action's outcome: success, partial failure (warning) or failure (error), with the
   * conflict reload or the first readable error as the description, followed by the rebuild notice
   * when the written projects changed the public site.
   *
   * @param {ProjectBulkAction} action - Bulk action.
   * @param {number} total - Projects attempted.
   * @param {number} failures - Projects whose request failed.
   * @param {boolean} siteChanged - Whether the written projects changed the public site.
   * @param {boolean} conflict - Whether a failure was a version conflict.
   * @param {string | null} message - First readable error of another failure.
   */
  private report(
    action: ProjectBulkAction,
    total: number,
    failures: number,
    siteChanged: boolean,
    conflict: boolean,
    message: string | null,
  ): void {
    const texts: ProjectBulkTexts = PROJECT_BULK_TEXTS[action];
    if (failures === 0) {
      this.toasts.success(
        `${texts.done(total)}.`,
        siteChanged ? { description: withSiteRebuildNotice() } : {},
      );
      return;
    }
    const reason: string = conflict
      ? $localize`:@@admin.projects.bulk.conflict:Un article a été modifié entre-temps\u00a0: la liste a été rechargée, recommencez.`
      : (message ?? $localize`:@@admin.projects.bulk.failed:La requête a échoué.`);
    const description: string =
      failures < 2
        ? $localize`:@@admin.projects.bulk.failures.one:1 échec\u00a0: ${reason}:reason:`
        : $localize`:@@admin.projects.bulk.failures.other:${failures}:count: échecs\u00a0: ${reason}:reason:`;
    if (failures === total) {
      this.toasts.error(
        total < 2
          ? $localize`:@@admin.projects.bulk.noneChanged.one:Aucun article modifié sur ${total}:total:.`
          : $localize`:@@admin.projects.bulk.noneChanged.other:Aucun article modifié sur ${total}:total:.`,
        { description },
      );
    } else {
      this.toasts.warning(`${texts.partial(total - failures, total)}.`, {
        description: siteChanged ? withSiteRebuildNotice(description) : description,
      });
    }
  }

  /**
   * Method sameQuery
   *
   * @description
   * Whether two table states write the same query parameters.
   *
   * @param {DataTableState} a - First state.
   * @param {DataTableState} b - Second state.
   *
   * @returns {boolean} Whether their URLs match.
   */
  private sameQuery(a: DataTableState, b: DataTableState): boolean {
    return JSON.stringify(projectTableQuery(a)) === JSON.stringify(projectTableQuery(b));
  }

  /**
   * Method load
   * @method load
   *
   * @description
   * Loads the collection.
   *
   * @returns {Promise<void>} Completion after the load attempt.
   */
  private load(): Promise<void> {
    return this.store.load();
  }

  /**
   * Method retry
   * @method retry
   *
   * @description
   * Loads the collection again after a failure. The button pressed leaves with its alert: the focus goes to that of
   * the next failure, else to the first control of the list. The search field is passed over, because it would open
   * the keyboard of a phone.
   *
   * @returns {Promise<void>} Completion after the load attempt.
   */
  protected async retry(): Promise<void> {
    await this.load();
    restoreFocus(
      this.host,
      'ui-form-alerts button, content-project-list-dataview :is(a, button), content-project-order-dataview button',
      this.injector,
    );
  }

  /**
   * Method showView
   *
   * @description
   * Follows the address between the list and the order. The control that had the focus leaves with its view: the
   * focus goes to the start of the new one.
   *
   * @param {boolean} order - Whether the address asks for the order.
   *
   * @returns {void}
   */
  private showView(order: boolean): void {
    if (order === this.orderRequested()) return;
    this.orderRequested.set(order);
    if (!order) this.openedHere = false;
    afterNextRender(
      {
        read: (): void => {
          const { activeElement, body }: Document = this.host.ownerDocument;
          if (activeElement && activeElement !== body) return;
          this.viewStart()?.nativeElement.focus({ preventScroll: true });
        },
      },
      { injector: this.injector },
    );
  }

  /**
   * Method reportFailure
   *
   * @description
   * After a failed write, reloads the list and warns when it no longer matches the stored one (a version conflict, a
   * publication deleted elsewhere), otherwise toasts the readable error message.
   *
   * @param {string} [conflict] - Message of a version conflict, when it is not the one of an article.
   *
   * @returns {Promise<void>} Completion after the toast and any reload.
   */
  private async reportFailure(
    conflict: string = $localize`:@@admin.projects.toast.conflict:L’article a été modifié entre-temps\u00a0: la liste a été rechargée, recommencez.`,
  ): Promise<void> {
    const gone: boolean = this.store.writeError()?.status === 404;
    if (this.store.conflict() || gone) {
      this.toasts.warning(
        gone
          ? $localize`:@@admin.articles.toast.gone:L’article n’existe plus\u00a0: la liste a été rechargée.`
          : conflict,
      );
      await this.load();
      return;
    }
    const error: { readonly message: string } | null | undefined = this.store.writeError();
    if (error) this.toasts.error(error.message);
  }
  // #endregion
}

import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  LOCALE_ID,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChildren,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { NgTemplateOutlet, ViewportScroller } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, type ParamMap } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideCircleAlert, lucideRefreshCw } from '@ng-icons/lucide';
import {
  AdminSeoDashboardStore,
  SEO_RANGES,
  type AdminSeoDashboardStoreType,
  type AnalyticsData,
  type SearchConsoleData,
  type SeoDashboard,
  type SeoRange,
  type SeoRefreshOutcome,
  type WebVitalsData,
} from '@vfortin/content-web-data-access/admin';
import {
  ALERT_IMPORTS,
  ButtonDirective,
  PAGE_HEADER_IMPORTS,
  SETTINGS_SECTION,
  SkeletonDirective,
  SpinnerComponent,
  TabsContentDirective,
  TabsDirective,
  TabsListDirective,
  TabsTriggerDirective,
  TileDirective,
  ToastService,
  ToggleGroupDirective,
  ToggleGroupItemDirective,
  TooltipDirective,
  type ToggleGroupValue,
} from '@vfortin/ui';
import {
  SEO_RANGE_LABELS,
  SEO_RANGE_SHORT_LABELS,
} from '@internal/content-web-feature-admin/lib/constants/seo-dashboard-labels.constants';
import { DASHBOARD_TILE } from '@internal/content-web-feature-admin/lib/constants/dashboard-tile.constants';
import type { SeoFormatter } from '@internal/content-web-feature-admin/lib/models/seo-formatter/seo-formatter.interface';
import type { SeoTab } from '@internal/content-web-feature-admin/lib/models/seo-tab/seo-tab.type';
import type { SeoSectionView } from '@internal/content-web-feature-admin/lib/models/seo-section-view/seo-section-view.interface';
import { SeoAnalyticsPanelComponent } from '@internal/content-web-feature-admin/lib/ui/components/seo-analytics-panel/seo-analytics-panel.component';
import { SeoAuditPanelComponent } from '@internal/content-web-feature-admin/lib/ui/components/seo-audit-panel/seo-audit-panel.component';
import { SeoOverviewPanelComponent } from '@internal/content-web-feature-admin/lib/ui/components/seo-overview-panel/seo-overview-panel.component';
import { SeoSearchConsolePanelComponent } from '@internal/content-web-feature-admin/lib/ui/components/seo-search-console-panel/seo-search-console-panel.component';
import { SeoSourceStateComponent } from '@internal/content-web-feature-admin/lib/ui/components/seo-source-state/seo-source-state.component';
import { SeoWebVitalsPanelComponent } from '@internal/content-web-feature-admin/lib/ui/components/seo-web-vitals-panel/seo-web-vitals-panel.component';
import { seoFormatter } from '@internal/content-web-feature-admin/lib/utils/seo-format/seo-format.utils';
import {
  seoRangeFromParam,
  seoRangeParam,
} from '@internal/content-web-feature-admin/lib/utils/seo-range-query/seo-range-query.utils';
import { seoSectionView } from '@internal/content-web-feature-admin/lib/utils/seo-section/seo-section.utils';
import {
  SEO_TABS,
  seoTabFromParam,
  seoTabParam,
} from '@internal/content-web-feature-admin/lib/utils/seo-tab-query/seo-tab-query.utils';

/**
 * Constant CLOCK_MS
 *
 * @description
 * Period of the page clock that turns the « too soon » tooltip back into the default one.
 *
 * @type {number}
 */
const CLOCK_MS: number = 30_000;

/**
 * Interface ReportPlaceholder
 * @interface ReportPlaceholder
 *
 * @description
 * What stands for a tab while the dashboard loads: the tile that opens it (its heading, its figures and
 * its curve, each where the tab has one), then the first reports under it.
 */
interface ReportPlaceholder {
  readonly heading: boolean;
  readonly figures: readonly number[];
  readonly figureColumns: string;
  readonly chart: boolean;
  readonly reports: readonly number[];
  readonly reportColumns: string;
}

/** Columns of three reports under the opening tile, the first one alone on its row between two widths. */
const THREE_REPORTS: Pick<ReportPlaceholder, 'reports' | 'reportColumns'> = {
  reports: [0, 1, 2],
  reportColumns:
    'grid gap-5 @min-[40rem]/dashboard:grid-cols-2 @min-[60rem]/dashboard:grid-cols-3 @min-[40rem]/dashboard:[&>:first-child]:col-span-2 @min-[60rem]/dashboard:[&>:first-child]:col-span-1',
};

/** Columns of two reports under the opening tile. */
const TWO_REPORTS: Pick<ReportPlaceholder, 'reports' | 'reportColumns'> = {
  reports: [0, 1],
  reportColumns: 'grid gap-5 @min-[56rem]/dashboard:grid-cols-2',
};

/**
 * Constant REPORT_PLACEHOLDERS
 *
 * @description
 * Placeholder of each tab, laid out like its report so that nothing jumps when the figures arrive.
 *
 * @type {Readonly<Record<SeoTab, ReportPlaceholder>>}
 */
const REPORT_PLACEHOLDERS: Readonly<Record<SeoTab, ReportPlaceholder>> = {
  overview: {
    heading: false,
    figures: [0, 1, 2, 3],
    figureColumns: 'grid grid-cols-2 @min-[48rem]/dashboard:grid-cols-4',
    chart: true,
    ...THREE_REPORTS,
  },
  'search-console': {
    heading: true,
    figures: [0, 1, 2, 3],
    figureColumns: 'grid grid-cols-2 @min-[60rem]/dashboard:grid-cols-4',
    chart: true,
    ...THREE_REPORTS,
  },
  audience: {
    heading: true,
    figures: [0, 1, 2, 3, 4],
    figureColumns:
      'grid grid-cols-2 @min-[48rem]/dashboard:grid-cols-3 @min-[66rem]/dashboard:grid-cols-5',
    chart: true,
    ...THREE_REPORTS,
  },
  vitals: {
    heading: true,
    figures: [0, 1, 2, 3],
    figureColumns: 'grid grid-cols-2 @min-[60rem]/dashboard:grid-cols-4',
    chart: false,
    ...TWO_REPORTS,
  },
  audit: {
    heading: true,
    figures: [0, 1, 2, 3, 4, 5],
    figureColumns:
      'grid grid-cols-2 @min-[40rem]/dashboard:grid-cols-3 @min-[64rem]/dashboard:grid-cols-6',
    chart: false,
    ...TWO_REPORTS,
  },
};

/**
 * Component AdminDashboardPageComponent
 * @class AdminDashboardPageComponent
 *
 * @description
 * « Tableau de bord » page (D47), the administration's landing page: the page header with the time of
 * the latest collection, the window toggle (7, 28, 90 days or 1 year, kept in `?periode=`) and
 * « Actualiser »; then one tab set (kept in `?onglet=`), « Vue d’ensemble » first and one tab per source
 * after it: Search Console, Audience (GA4), Core Web Vitals and the internal SEO audit (D51). Each
 * Google tab shows its own state (variables to set, no collection yet, a failed collection above the
 * last good report); another window keeps the previous figures dimmed until it arrives. « Actualiser »
 * starts a background refresh, disabled with a spinner while it runs (the store polls until it ends);
 * within 10 minutes of the previous one its tooltip gives the next allowed time and a refused request
 * is a warning toast.
 */
@Component({
  selector: 'content-admin-dashboard-page',
  imports: [
    ALERT_IMPORTS,
    ButtonDirective,
    NgIcon,
    NgTemplateOutlet,
    PAGE_HEADER_IMPORTS,
    SeoAnalyticsPanelComponent,
    SeoAuditPanelComponent,
    SeoOverviewPanelComponent,
    SeoSearchConsolePanelComponent,
    SeoSourceStateComponent,
    SeoWebVitalsPanelComponent,
    SkeletonDirective,
    SpinnerComponent,
    TabsContentDirective,
    TabsDirective,
    TabsListDirective,
    TabsTriggerDirective,
    TileDirective,
    ToggleGroupDirective,
    ToggleGroupItemDirective,
    TooltipDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AdminSeoDashboardStore],
  host: { class: 'flex min-h-dvh flex-col' },
  templateUrl: './admin-dashboard-page.component.html',
})
export class AdminDashboardPageComponent {
  // #region Properties
  /**
   * Property store
   * @readonly
   *
   * @description
   * Page-scoped dashboard state and commands.
   *
   * @type {AdminSeoDashboardStoreType}
   */
  protected readonly store: AdminSeoDashboardStoreType =
    inject<AdminSeoDashboardStoreType>(AdminSeoDashboardStore);

  /**
   * Property rangeLabels
   * @readonly
   *
   * @description
   * Names of the windows on the toggle.
   *
   * @type {Readonly<Record<SeoRange, string>>}
   */
  protected readonly rangeLabels: Readonly<Record<SeoRange, string>> = SEO_RANGE_LABELS;

  /**
   * Property rangeShortLabels
   * @readonly
   *
   * @description
   * Names of the windows on a narrow page.
   *
   * @type {Readonly<Record<SeoRange, string>>}
   */
  protected readonly rangeShortLabels: Readonly<Record<SeoRange, string>> = SEO_RANGE_SHORT_LABELS;

  /**
   * Property rangeClasses
   * @readonly
   *
   * @description
   * Item of the window toggle, 36 px high with its ground, as the button beside it, and 40 px on a touch
   * screen. Without a border, it takes the focus ring of links.
   *
   * @type {string}
   */
  protected readonly rangeClasses: string =
    'relative h-8 min-w-0 rounded-full border-0 px-3.5 text-sm/5 outline-2 focus-visible:outline-accent/55 @max-[640px]:grow @max-[640px]:px-2 pointer-coarse:h-9 pointer-coarse:min-w-10 pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-0.5';

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icons of the page.
   */
  protected readonly icons: {
    readonly refresh: string;
    readonly error: string;
  } = {
    refresh: lucideRefreshCw,
    error: lucideCircleAlert,
  } as const;

  /**
   * Property tab
   * @readonly
   *
   * @description
   * Tab shown, read from `?onglet=` so that a report can be linked and survives a reload; the overview
   * without it.
   */
  protected readonly tab: WritableSignal<SeoTab> = signal<SeoTab>('overview');

  /** Classes of a tile, for the reports of the loading placeholder. */
  protected readonly tile: typeof DASHBOARD_TILE = DASHBOARD_TILE;

  /** Classes of the notices above the reports, the ones of every page of the administration. */
  protected readonly settings: typeof SETTINGS_SECTION = SETTINGS_SECTION;

  /** Loading placeholder of the tab shown. */
  protected readonly placeholder: Signal<ReportPlaceholder> = computed<ReportPlaceholder>(
    (): ReportPlaceholder => REPORT_PLACEHOLDERS[this.tab()],
  );

  /**
   * Property format
   * @readonly
   *
   * @description
   * Formatters of the build locale.
   *
   * @type {SeoFormatter}
   */
  private readonly format: SeoFormatter = seoFormatter(inject<string>(LOCALE_ID));

  /**
   * Property now
   * @readonly
   *
   * @description
   * Page clock, ticking every 30 s.
   *
   * @type {WritableSignal<number>}
   */
  private readonly now: WritableSignal<number> = signal<number>(Date.now());

  /**
   * Property dashboard
   * @readonly
   *
   * @description
   * Dashboard shown, the previous one while another window loads.
   *
   * @type {Signal<SeoDashboard | null>}
   */
  protected readonly dashboard: Signal<SeoDashboard | null> = computed<SeoDashboard | null>(
    (): SeoDashboard | null => this.store.dashboard(),
  );

  /**
   * Property stale
   * @readonly
   *
   * @description
   * Whether the figures shown belong to the window being replaced.
   *
   * @type {Signal<boolean>}
   */
  protected readonly stale: Signal<boolean> = computed<boolean>(
    (): boolean => this.store.loading() && this.store.dashboard() !== null,
  );

  /**
   * Property searchConsole
   * @readonly
   *
   * @description
   * Search Console section.
   *
   * @type {Signal<SeoSectionView<SearchConsoleData> | null>}
   */
  protected readonly searchConsole: Signal<SeoSectionView<SearchConsoleData> | null> =
    computed<SeoSectionView<SearchConsoleData> | null>(
      (): SeoSectionView<SearchConsoleData> | null => {
        const dashboard: SeoDashboard | null = this.dashboard();
        return dashboard ? seoSectionView<SearchConsoleData>(dashboard.searchConsole) : null;
      },
    );

  /**
   * Property analytics
   * @readonly
   *
   * @description
   * GA4 section.
   *
   * @type {Signal<SeoSectionView<AnalyticsData> | null>}
   */
  protected readonly analytics: Signal<SeoSectionView<AnalyticsData> | null> =
    computed<SeoSectionView<AnalyticsData> | null>((): SeoSectionView<AnalyticsData> | null => {
      const dashboard: SeoDashboard | null = this.dashboard();
      return dashboard ? seoSectionView<AnalyticsData>(dashboard.analytics) : null;
    });

  /**
   * Property webVitals
   * @readonly
   *
   * @description
   * Core Web Vitals section.
   *
   * @type {Signal<SeoSectionView<WebVitalsData> | null>}
   */
  protected readonly webVitals: Signal<SeoSectionView<WebVitalsData> | null> =
    computed<SeoSectionView<WebVitalsData> | null>((): SeoSectionView<WebVitalsData> | null => {
      const dashboard: SeoDashboard | null = this.dashboard();
      return dashboard ? seoSectionView<WebVitalsData>(dashboard.webVitals) : null;
    });

  /**
   * Property tabs
   * @readonly
   *
   * @description
   * Triggers of the tab set: name and whether the source's last collection failed, which a
   * warning dot and a visually hidden phrase say on the trigger.
   */
  protected readonly tabs: Signal<
    readonly {
      readonly id: SeoTab;
      readonly label: string;
      readonly failed: boolean;
    }[]
  > = computed((): { id: SeoTab; label: string; failed: boolean }[] => {
    const labels: Readonly<Record<SeoTab, string>> = {
      overview: $localize`:@@admin.dashboard.overview.title:Vue d’ensemble`,
      'search-console': 'Search Console',
      audience: $localize`:@@admin.dashboard.analytics.title:Audience`,
      vitals: 'Core Web Vitals',
      audit: $localize`:@@admin.dashboard.audit.title:Audit SEO`,
    };
    const failed: Readonly<Record<SeoTab, boolean>> = {
      overview: false,
      'search-console': this.searchConsole()?.status === 'error',
      audience: this.analytics()?.status === 'error',
      vitals: this.webVitals()?.status === 'error',
      audit: false,
    };
    return SEO_TABS.map((id: SeoTab): { id: SeoTab; label: string; failed: boolean } => ({
      id,
      label: labels[id],
      failed: failed[id],
    }));
  });

  /**
   * Property collected
   * @readonly
   *
   * @description
   * Day and time of the most recent report shown, `null` before any collection.
   *
   * @type {Signal<{ readonly day: string; readonly time: string } | null>}
   */
  protected readonly collected: Signal<{ readonly day: string; readonly time: string } | null> =
    computed((): { day: string; time: string } | null => {
      const times: number[] = [this.searchConsole(), this.analytics(), this.webVitals()]
        .map((view: SeoSectionView<unknown> | null): string | null => view?.fetchedAt ?? null)
        .filter((time: string | null): time is string => time !== null)
        .map((time: string): number => Date.parse(time));
      if (!times.length) return null;
      const latest: string = new Date(Math.max(...times)).toISOString();
      return { day: this.format.instantDay(latest), time: this.format.time(latest) };
    });

  /**
   * Property tooSoonUntil
   * @readonly
   *
   * @description
   * Formatted time a refresh is accepted again, `null` when it already is.
   *
   * @type {Signal<string | null>}
   */
  protected readonly tooSoonUntil: Signal<string | null> = computed<string | null>(
    (): string | null => {
      const next: string | null = this.store.nextAllowedAt();
      return next && Date.parse(next) > this.now() ? this.format.time(next) : null;
    },
  );

  /**
   * Property refreshTooltip
   * @readonly
   *
   * @description
   * Tooltip of « Actualiser ».
   *
   * @type {Signal<string>}
   */
  protected readonly refreshTooltip: Signal<string> = computed<string>((): string => {
    if (this.store.refreshing())
      return $localize`:@@admin.dashboard.refresh.runningTooltip:Collecte en cours auprès de Google…`;
    const until: string | null = this.tooSoonUntil();
    return until
      ? $localize`:@@admin.dashboard.refresh.tooSoonTooltip:Prochaine actualisation possible à ${until}:time:`
      : $localize`:@@admin.dashboard.refresh.tooltip:Collecter Search Console, Analytics et PageSpeed maintenant`;
  });

  /**
   * Property route
   * @readonly
   *
   * @description
   * Route of the page, whose `?periode=` selects the window.
   *
   * @type {ActivatedRoute}
   */
  private readonly route: ActivatedRoute = inject<ActivatedRoute>(ActivatedRoute);

  /**
   * Property router
   * @readonly
   *
   * @description
   * Router writing the window to the URL.
   *
   * @type {Router}
   */
  private readonly router: Router = inject<Router>(Router);

  /**
   * Property toasts
   * @readonly
   *
   * @description
   * Toaster of the admin layout, announcing refresh outcomes.
   *
   * @type {ToastService}
   */
  private readonly toasts: ToastService = inject<ToastService>(ToastService);

  /**
   * Property scroller
   * @readonly
   *
   * @description
   * Scrolls the document, which holds the page.
   *
   * @type {ViewportScroller}
   */
  private readonly scroller: ViewportScroller = inject<ViewportScroller>(ViewportScroller);

  /**
   * Property triggers
   * @readonly
   *
   * @description
   * Tabs of the page header, one of which takes the focus when the overview opens it.
   *
   * @type {Signal<readonly TabsTriggerDirective[]>}
   */
  private readonly triggers: Signal<readonly TabsTriggerDirective[]> =
    viewChildren<TabsTriggerDirective>(TabsTriggerDirective);
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Follows `?periode=` (links, back and forward) to load its window, ticks the page clock and toasts the end of a refresh this page started or followed.
   */
  public constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params: ParamMap): void => {
      this.tab.set(seoTabFromParam(params.get('onglet')));
      const range: SeoRange = seoRangeFromParam(params.get('periode'));
      if (range !== this.store.range() || this.store.loadCallState().status === 'idle')
        void this.store.load(range);
    });
    const clock: ReturnType<typeof setInterval> = setInterval(
      (): void => this.now.set(Date.now()),
      CLOCK_MS,
    );
    const destroy: DestroyRef = inject<DestroyRef>(DestroyRef);
    destroy.onDestroy((): void => clearInterval(clock));
    let wasRunning: boolean = false;
    effect((): void => {
      const running: boolean = this.store.dashboard()?.refresh.running ?? false;
      if (wasRunning && !running && this.store.pollCallState().status === 'success') {
        untracked((): void => {
          this.toasts.success(
            $localize`:@@admin.dashboard.refresh.done:Tableau de bord actualisé.`,
          );
        });
      }
      wasRunning = running;
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method selectRange
   * @method selectRange
   *
   * @description
   * Writes a window chosen on the toggle to `?periode=`, which loads it.
   *
   * @param {ToggleGroupValue<SeoRange>} value - Chosen window.
   */
  protected selectRange(value: ToggleGroupValue<SeoRange>): void {
    const range: SeoRange | undefined = SEO_RANGES.find(
      (candidate: SeoRange): boolean => candidate === value,
    );
    if (!range || range === this.store.range()) return;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { periode: seoRangeParam(range) },
      queryParamsHandling: 'merge',
    });
  }

  /**
   * Method selectTab
   * @method selectTab
   *
   * @description
   * Shows a tab and keeps it in `?onglet=`, replacing the history entry so that Back leaves the
   * dashboard instead of walking the tabs; the window parameter is kept.
   *
   * @param {string | null} value - Value of the selected trigger.
   * @returns {void}
   */
  protected selectTab(value: string | null): void {
    const tab: SeoTab = seoTabFromParam(value);
    if (tab === this.tab()) return;
    this.tab.set(tab);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { onglet: seoTabParam(tab) },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  /**
   * Method openTab
   * @method openTab
   *
   * @description
   * Opens a tab from a control of the overview: that control leaves with its panel, so the focus moves
   * to the tab and the page goes back to its top.
   *
   * @param {SeoTab} tab - Tab to open.
   * @returns {void}
   */
  protected openTab(tab: SeoTab): void {
    this.selectTab(tab);
    this.triggers()
      .find((trigger: TabsTriggerDirective): boolean => trigger.value() === tab)
      ?.focus();
    this.scroller.scrollToPosition([0, 0]);
  }

  /**
   * Method refresh
   * @method refresh
   *
   * @description
   * Starts a refresh and toasts a refusal or a failure; the start itself shows on the button.
   */
  protected async refresh(): Promise<void> {
    const outcome: SeoRefreshOutcome | null = await this.store.refresh();
    if (outcome === null || outcome.status === 'started') return;
    if (outcome.status === 'too-soon') {
      this.toasts.warning(
        $localize`:@@admin.dashboard.refresh.tooSoon:Actualisation trop rapprochée de la précédente.`,
        {
          description: outcome.retryAt
            ? $localize`:@@admin.dashboard.refresh.tooSoonDescription:Prochaine actualisation possible à ${this.format.time(outcome.retryAt)}:time:.`
            : $localize`:@@admin.dashboard.refresh.tooSoonLater:Réessayez dans quelques minutes.`,
        },
      );
      return;
    }
    this.toasts.error(
      $localize`:@@admin.dashboard.refresh.failed:L’actualisation n’a pas pu démarrer.`,
      { description: outcome.error.message },
    );
  }

  /**
   * Method reload
   * @method reload
   *
   * @description
   * Retries the read of the current window after a failure.
   */
  protected reload(): void {
    void this.store.load(this.store.range());
  }
  // #endregion
}

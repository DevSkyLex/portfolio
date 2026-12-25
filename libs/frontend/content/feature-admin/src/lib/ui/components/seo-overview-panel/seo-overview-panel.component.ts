import {
  ChangeDetectionStrategy,
  Component,
  LOCALE_ID,
  booleanAttribute,
  computed,
  inject,
  input,
  output,
  signal,
  type InputSignal,
  type InputSignalWithTransform,
  type OutputEmitterRef,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import type {
  AnalyticsData,
  SearchConsoleData,
  SeoDashboard,
} from '@vfortin/content-web-data-access/admin';
import {
  AreaChartComponent,
  BarListComponent,
  CARD_IMPORTS,
  ButtonDirective,
  EMPTY_IMPORTS,
  LineChartComponent,
  ToggleGroupDirective,
  ToggleGroupItemDirective,
  type BarListItem,
  type ChartSeries,
  type ToggleGroupValue,
} from '@vfortin/ui';
import type { SeoFormatter } from '@internal/content-web-feature-admin/lib/models/seo-formatter/seo-formatter.interface';
import type {
  SeoMeasure,
  SeoMeasureId,
} from '@internal/content-web-feature-admin/lib/models/seo-measure/seo-measure.interface';
import type { SeoPage } from '@internal/content-web-feature-admin/lib/models/seo-page/seo-page.interface';
import type { SeoSourceStatus } from '@internal/content-web-feature-admin/lib/models/seo-source-status/seo-source-status.interface';
import type { SeoTab } from '@internal/content-web-feature-admin/lib/models/seo-tab/seo-tab.type';
import type { SeoTask } from '@internal/content-web-feature-admin/lib/models/seo-task/seo-task.interface';
import { CreateShortcutsComponent } from '@internal/content-web-feature-admin/lib/ui/components/create-shortcuts/create-shortcuts.component';
import { SeoKpiTileComponent } from '@internal/content-web-feature-admin/lib/ui/components/seo-kpi-tile/seo-kpi-tile.component';
import { SeoSourceListComponent } from '@internal/content-web-feature-admin/lib/ui/components/seo-source-list/seo-source-list.component';
import { SeoTaskListComponent } from '@internal/content-web-feature-admin/lib/ui/components/seo-task-list/seo-task-list.component';
import { seoFormatter } from '@internal/content-web-feature-admin/lib/utils/seo-format/seo-format.utils';
import { seoMeasures } from '@internal/content-web-feature-admin/lib/utils/seo-measures/seo-measures.utils';
import { seoSectionView } from '@internal/content-web-feature-admin/lib/utils/seo-section/seo-section.utils';
import { seoSourceStatuses } from '@internal/content-web-feature-admin/lib/utils/seo-source-statuses/seo-source-statuses.utils';
import { seoTasks } from '@internal/content-web-feature-admin/lib/utils/seo-tasks/seo-tasks.utils';
import { seoTopPages } from '@internal/content-web-feature-admin/lib/utils/seo-top-pages/seo-top-pages.utils';

/**
 * Constant MEASURE_IDS
 *
 * @description
 * Measures of the overview in display order; the first one with a report opens the chart.
 *
 * @type {readonly SeoMeasureId[]}
 */
const MEASURE_IDS: readonly SeoMeasureId[] = ['visitors', 'views', 'clicks', 'position'];

/**
 * Constant LISTED_ROWS
 *
 * @description
 * Rows of the « Pages les plus vues » and « Recherches Google » cards; the reports hold the full lists.
 *
 * @type {number}
 */
const LISTED_ROWS: number = 5;

/**
 * Component SeoOverviewPanelComponent
 * @class SeoOverviewPanelComponent
 *
 * @description
 * « Vue d’ensemble », the tab the « Tableau de bord » opens on: a row of four selectable figure cards
 * (visitors, page views, clicks from Google, average position), then the daily curve of the chosen one, in
 * the colour of the site, with the period compared written once; then what to fix, the most viewed pages
 * and the main Google queries; last, the links that add to the site and when each source was collected.
 * Everything comes from the dashboard already loaded. A source without a report says so in words where its
 * figures would be, and leaves the rest of the tab usable.
 */
@Component({
  selector: 'content-seo-overview-panel',
  imports: [
    CARD_IMPORTS,
    AreaChartComponent,
    BarListComponent,
    ButtonDirective,
    CreateShortcutsComponent,
    EMPTY_IMPORTS,
    LineChartComponent,
    SeoKpiTileComponent,
    SeoSourceListComponent,
    SeoTaskListComponent,
    ToggleGroupDirective,
    ToggleGroupItemDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-4' },
  templateUrl: './seo-overview-panel.component.html',
})
export class SeoOverviewPanelComponent {
  // #region Properties
  /**
   * Property dashboard
   * @readonly
   *
   * @description
   * Dashboard shown.
   *
   * @type {InputSignal<SeoDashboard>}
   */
  public readonly dashboard: InputSignal<SeoDashboard> = input.required<SeoDashboard>();

  /**
   * Property stale
   * @readonly
   *
   * @description
   * Whether another window is loading.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly stale: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property tabRequested
   * @readonly
   *
   * @description
   * Tab a control of the overview opens.
   *
   * @type {OutputEmitterRef<SeoTab>}
   */
  public readonly tabRequested: OutputEmitterRef<SeoTab> = output<SeoTab>();

  /**
   * Property format
   * @readonly
   *
   * @description
   * Formatters of the build locale.
   *
   * @type {SeoFormatter}
   */
  protected readonly format: SeoFormatter = seoFormatter(inject<string>(LOCALE_ID));

  /**
   * Property chosen
   * @readonly
   *
   * @description
   * Measure the user chose, `null` until then.
   *
   * @type {WritableSignal<SeoMeasureId | null>}
   */
  private readonly chosen: WritableSignal<SeoMeasureId | null> = signal<SeoMeasureId | null>(null);

  /**
   * Property measures
   * @readonly
   *
   * @description
   * The four figures with their daily charts.
   *
   * @type {Signal<Readonly<Record<SeoMeasureId, SeoMeasure>>>}
   */
  protected readonly measures: Signal<Readonly<Record<SeoMeasureId, SeoMeasure>>> = computed<
    Readonly<Record<SeoMeasureId, SeoMeasure>>
  >((): Readonly<Record<SeoMeasureId, SeoMeasure>> => seoMeasures(this.dashboard(), this.format));

  /**
   * Property selected
   * @readonly
   *
   * @description
   * Measure drawn: the user's choice, else the first one whose source has a report.
   *
   * @type {Signal<SeoMeasureId>}
   */
  protected readonly selected: Signal<SeoMeasureId> = computed<SeoMeasureId>(
    (): SeoMeasureId =>
      this.chosen() ??
      MEASURE_IDS.find((id: SeoMeasureId): boolean => this.measures()[id].unavailable === null) ??
      'visitors',
  );

  /**
   * Property current
   * @readonly
   *
   * @description
   * Measure drawn.
   *
   * @type {Signal<SeoMeasure>}
   */
  protected readonly current: Signal<SeoMeasure> = computed<SeoMeasure>(
    (): SeoMeasure => this.measures()[this.selected()],
  );

  /**
   * Property series
   * @readonly
   *
   * @description
   * The measure drawn as one line, for the average position.
   *
   * @type {Signal<readonly ChartSeries[]>}
   */
  protected readonly series: Signal<readonly ChartSeries[]> = computed<readonly ChartSeries[]>(
    (): readonly ChartSeries[] => {
      const { figure, points } = this.current();
      return [{ key: figure.id, label: figure.label, tone: 'brand', points }];
    },
  );

  /**
   * Property tasks
   * @readonly
   *
   * @description
   * What the owner can fix, the most serious first.
   *
   * @type {Signal<readonly SeoTask[]>}
   */
  protected readonly tasks: Signal<readonly SeoTask[]> = computed<readonly SeoTask[]>(
    (): readonly SeoTask[] => seoTasks(this.dashboard()),
  );

  /**
   * Property pages
   * @readonly
   *
   * @description
   * Most viewed pages, named by their article.
   *
   * @type {Signal<readonly BarListItem[]>}
   */
  protected readonly pages: Signal<readonly BarListItem[]> = computed<readonly BarListItem[]>(
    (): readonly BarListItem[] => {
      const { analytics, audit } = this.dashboard();
      const data: AnalyticsData | null = seoSectionView<AnalyticsData>(analytics).data;
      return seoTopPages(data?.pages ?? [], audit.projects, LISTED_ROWS).map(
        (page: SeoPage): BarListItem => ({
          key: page.key,
          label: page.name,
          value: page.views,
          display: this.format.count(page.views),
        }),
      );
    },
  );

  /**
   * Property queries
   * @readonly
   *
   * @description
   * Google queries bringing the most clicks.
   *
   * @type {Signal<readonly BarListItem[]>}
   */
  protected readonly queries: Signal<readonly BarListItem[]> = computed<readonly BarListItem[]>(
    (): readonly BarListItem[] => {
      const data: SearchConsoleData | null = seoSectionView<SearchConsoleData>(
        this.dashboard().searchConsole,
      ).data;
      return [...(data?.queries ?? [])]
        .sort(
          (a: SearchConsoleData['queries'][number], b: SearchConsoleData['queries'][number]) =>
            b.clicks - a.clicks,
        )
        .slice(0, LISTED_ROWS)
        .map((row: SearchConsoleData['queries'][number]): BarListItem => ({
          key: row.key,
          label: row.key,
          value: row.clicks,
          display: this.clickCount(row.clicks),
        }));
    },
  );

  /**
   * Property sources
   * @readonly
   *
   * @description
   * Collection state of every source.
   *
   * @type {Signal<readonly SeoSourceStatus[]>}
   */
  protected readonly sources: Signal<readonly SeoSourceStatus[]> = computed<
    readonly SeoSourceStatus[]
  >((): readonly SeoSourceStatus[] => seoSourceStatuses(this.dashboard(), this.format));

  /**
   * Property measureClasses
   * @readonly
   *
   * @description
   * Toggle item of a figure, without a box of its own: the card it holds is its surface. Its focus ring
   * stays inside.
   *
   * @type {string}
   */
  protected readonly measureClasses: string =
    'flex h-auto min-w-0 flex-col items-stretch justify-start gap-0 rounded-xl border-0 p-0 text-start whitespace-normal outline-2 -outline-offset-2 hover:bg-transparent focus-visible:outline-accent/55 active:scale-100 aria-pressed:bg-transparent';

  /**
   * Property measureCardClasses
   * @readonly
   *
   * @description
   * Card of a figure: the one drawn in the chart takes the selected surface and a stronger border.
   *
   * @type {string}
   */
  protected readonly measureCardClasses: string =
    'h-full w-full transition-colors duration-(--dur-pop) motion-reduce:transition-none in-[[aria-pressed=false]:hover]:bg-surface-hover in-[[aria-pressed=true]]:border-fg-faint in-[[aria-pressed=true]]:bg-surface-selected';
  // #endregion

  // #region Methods
  /**
   * Method select
   * @method select
   *
   * @description
   * Draws the chart of a figure.
   *
   * @param {ToggleGroupValue<SeoMeasureId>} value - Value of the figure pressed.
   * @returns {void}
   */
  protected select(value: ToggleGroupValue<SeoMeasureId>): void {
    this.chosen.set(MEASURE_IDS.find((id: SeoMeasureId): boolean => id === value) ?? null);
  }

  /**
   * Method clickCount
   * @method clickCount
   *
   * @description
   * Count of clicks with its noun.
   *
   * @param {number} count - Number of clicks.
   * @returns {string} Formatted count.
   */
  private clickCount(count: number): string {
    return this.format.singular(count)
      ? $localize`:@@admin.dashboard.overview.clickCount.one:${this.format.count(count)}:count: clic`
      : $localize`:@@admin.dashboard.overview.clickCount.other:${this.format.count(count)}:count: clics`;
  }
  // #endregion
}

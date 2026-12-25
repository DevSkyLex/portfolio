import {
  ChangeDetectionStrategy,
  Component,
  LOCALE_ID,
  booleanAttribute,
  computed,
  inject,
  input,
  type InputSignal,
  type InputSignalWithTransform,
  type Signal,
} from '@angular/core';
import type { SearchConsoleData } from '@vfortin/content-web-data-access/admin';
import {
  AreaChartComponent,
  BarListComponent,
  ColumnChartComponent,
  DataTableComponent,
  DataTableEmptyDirective,
  EMPTY_IMPORTS,
  KeyComponent,
  LineChartComponent,
  ScatterChartComponent,
  TileDirective,
  type BarListItem,
  type ChartPoint,
  type ChartSeries,
  type DataTableColumn,
  type ScatterPoint,
} from '@vfortin/ui';
import { lucideFileText, lucideSearch } from '@ng-icons/lucide';
import {
  SEO_DEVICE_LABELS,
  SEO_DEVICE_ORDER,
} from '@internal/content-web-feature-admin/lib/constants/seo-dashboard-labels.constants';
import { DASHBOARD_TILE } from '@internal/content-web-feature-admin/lib/constants/dashboard-tile.constants';
import type { SeoFormatter } from '@internal/content-web-feature-admin/lib/models/seo-formatter/seo-formatter.interface';
import { SeoFigureListComponent } from '@internal/content-web-feature-admin/lib/ui/components/seo-figure-list/seo-figure-list.component';
import { SeoSectionHeaderComponent } from '@internal/content-web-feature-admin/lib/ui/components/seo-section-header/seo-section-header.component';
import type { SeoFigure } from '@internal/content-web-feature-admin/lib/models/seo-figure/seo-figure.interface';
import {
  searchConsoleFigures,
  seoComparison,
} from '@internal/content-web-feature-admin/lib/utils/seo-figures/seo-figures.utils';
import { seoFormatter } from '@internal/content-web-feature-admin/lib/utils/seo-format/seo-format.utils';

/**
 * Type SearchRow
 *
 * @description
 * One query, page or device of the report.
 */
type SearchRow = SearchConsoleData['queries'][number];

/**
 * Function pagePath
 *
 * @description
 * Path of an absolute page URL, as the admin names pages (`/articles/movah`, `/en/`); a value that
 * is not a URL stays as is.
 *
 * @param {string} url - Page URL.
 *
 * @returns {string} Path with its query.
 */
function pagePath(url: string): string {
  try {
    const parsed: URL = new URL(url);
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return url;
  }
}

/**
 * Component SeoSearchConsolePanelComponent
 * @class SeoSearchConsolePanelComponent
 *
 * @description
 * Search Console tab of the « Tableau de bord » (D47, D51): the period compared, written once; one card
 * of four figures (clicks, impressions, CTR, average position, lower being better); a grid of charts,
 * one measure each, never two scales on one chart: clicks per day as columns, impressions as an area,
 * CTR as a line, the position as an inverted line; queries placed by position and CTR beside the
 * clicks and impressions of each device; then the top queries and pages as sortable tables. `stale`
 * dims it while another window loads.
 */
@Component({
  selector: 'content-seo-search-console-panel',
  imports: [
    AreaChartComponent,
    BarListComponent,
    ColumnChartComponent,
    DataTableComponent,
    DataTableEmptyDirective,
    EMPTY_IMPORTS,
    KeyComponent,
    LineChartComponent,
    ScatterChartComponent,
    SeoFigureListComponent,
    SeoSectionHeaderComponent,
    TileDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-5' },
  templateUrl: './seo-search-console-panel.component.html',
})
export class SeoSearchConsolePanelComponent {
  // #region Properties
  /** Classes of a tile, of its title and of its table. */
  protected readonly tile: typeof DASHBOARD_TILE = DASHBOARD_TILE;

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icons of the empty tables.
   */
  protected readonly icons: { readonly query: string; readonly page: string } = {
    query: lucideSearch,
    page: lucideFileText,
  } as const;

  /**
   * Property data
   * @readonly
   *
   * @description
   * Report of the window.
   *
   * @type {InputSignal<SearchConsoleData>}
   */
  public readonly data: InputSignal<SearchConsoleData> = input.required<SearchConsoleData>();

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
   * Property comparison
   * @readonly
   *
   * @description
   * Period the figures are compared with.
   *
   * @type {Signal<string>}
   */
  protected readonly comparison: Signal<string> = computed<string>((): string =>
    seoComparison(this.data().window, this.kpis(), this.format),
  );

  /**
   * Property kpis
   * @readonly
   *
   * @description
   * Key figures of the window.
   *
   * @type {Signal<readonly SeoFigure[]>}
   */
  protected readonly kpis: Signal<readonly SeoFigure[]> = computed<readonly SeoFigure[]>(
    (): readonly SeoFigure[] => searchConsoleFigures(this.data(), this.format),
  );

  /**
   * Property clicks
   * @readonly
   *
   * @description
   * Clicks per day.
   *
   * @type {Signal<readonly ChartPoint[]>}
   */
  protected readonly clicks: Signal<readonly ChartPoint[]> = computed<readonly ChartPoint[]>(
    (): readonly ChartPoint[] =>
      this.data().daily.map((day: SearchConsoleData['daily'][number]): ChartPoint => ({
        label: this.format.day(day.date),
        value: day.clicks,
        display: this.format.count(day.clicks),
      })),
  );

  /**
   * Property impressions
   * @readonly
   *
   * @description
   * Impressions per day.
   *
   * @type {Signal<readonly ChartPoint[]>}
   */
  protected readonly impressions: Signal<readonly ChartPoint[]> = computed<readonly ChartPoint[]>(
    (): readonly ChartPoint[] =>
      this.data().daily.map((day: SearchConsoleData['daily'][number]): ChartPoint => ({
        label: this.format.day(day.date),
        value: day.impressions,
        display: this.format.count(day.impressions),
      })),
  );

  /**
   * Property ctr
   * @readonly
   *
   * @description
   * Click-through rate of each day, a ratio drawn as a line.
   *
   * @type {Signal<readonly ChartSeries[]>}
   */
  protected readonly ctr: Signal<readonly ChartSeries[]> = computed<readonly ChartSeries[]>(
    (): readonly ChartSeries[] => [
      {
        key: 'ctr',
        label: $localize`:@@admin.dashboard.searchConsole.ctr:CTR`,
        tone: 'brand',
        points: this.data().daily.map((day: SearchConsoleData['daily'][number]): ChartPoint => ({
          label: this.format.day(day.date),
          value: day.ctr,
          display: this.format.percent(day.ctr),
        })),
      },
    ],
  );

  /**
   * Property position
   * @readonly
   *
   * @description
   * Average position of each day, drawn inverted (first place at the top); a day without impressions
   * has no position and is left out.
   *
   * @type {Signal<readonly ChartSeries[]>}
   */
  protected readonly position: Signal<readonly ChartSeries[]> = computed<readonly ChartSeries[]>(
    (): readonly ChartSeries[] => [
      {
        key: 'position',
        label: $localize`:@@admin.dashboard.searchConsole.position:Position moyenne`,
        tone: 'brand',
        points: this.data()
          .daily.filter((day: SearchConsoleData['daily'][number]): boolean => day.position > 0)
          .map((day: SearchConsoleData['daily'][number]): ChartPoint => ({
            label: this.format.day(day.date),
            value: day.position,
            display: this.format.decimal(day.position),
          })),
      },
    ],
  );

  /**
   * Property opportunities
   * @readonly
   *
   * @description
   * Queries placed by average position and CTR; a query without a position is left out.
   *
   * @type {Signal<readonly ScatterPoint[]>}
   */
  protected readonly opportunities: Signal<readonly ScatterPoint[]> = computed<
    readonly ScatterPoint[]
  >((): readonly ScatterPoint[] =>
    this.data()
      .queries.filter((row: SearchRow): boolean => row.position > 0)
      .map((row: SearchRow): ScatterPoint => ({
        key: row.key,
        label: row.key,
        x: row.position,
        y: row.ctr,
        xDisplay: this.format.decimal(row.position),
        yDisplay: this.format.percent(row.ctr),
      })),
  );

  /**
   * Property deviceClicks
   * @readonly
   *
   * @description
   * Clicks per device with their share.
   *
   * @type {Signal<readonly BarListItem[]>}
   */
  protected readonly deviceClicks: Signal<readonly BarListItem[]> = computed<
    readonly BarListItem[]
  >((): readonly BarListItem[] => this.devices((row: SearchRow): number => row.clicks));

  /**
   * Property deviceImpressions
   * @readonly
   *
   * @description
   * Impressions per device with their share, in the same order as the clicks.
   *
   * @type {Signal<readonly BarListItem[]>}
   */
  protected readonly deviceImpressions: Signal<readonly BarListItem[]> = computed<
    readonly BarListItem[]
  >((): readonly BarListItem[] => this.devices((row: SearchRow): number => row.impressions));

  /**
   * Property queryColumns
   * @readonly
   *
   * @description
   * Columns of the top queries.
   *
   * @type {readonly DataTableColumn<SearchRow>[]}
   */
  protected readonly queryColumns: readonly DataTableColumn<SearchRow>[] = this.columns(
    $localize`:@@admin.dashboard.searchConsole.query:Requête`,
    (row: SearchRow): string => row.key,
  );

  /**
   * Property pageColumns
   * @readonly
   *
   * @description
   * Columns of the top pages, each named by its path.
   *
   * @type {readonly DataTableColumn<SearchRow>[]}
   */
  protected readonly pageColumns: readonly DataTableColumn<SearchRow>[] = this.columns(
    $localize`:@@admin.dashboard.searchConsole.page:Page`,
    (row: SearchRow): string => pagePath(row.key),
  );

  /**
   * Property rowKey
   * @readonly
   *
   * @description
   * Identity of a row, its query or URL.
   *
   * @type {(row: SearchRow) => string}
   */
  protected readonly rowKey: (row: SearchRow) => string = (row: SearchRow): string => row.key;
  // #endregion

  // #region Methods
  /**
   * Method devices
   * @method devices
   *
   * @description
   * One amount per device, in the fixed device order then any device Google may add, with its share
   * of the devices' total.
   *
   * @param {(row: SearchRow) => number} pick - Amount of a device.
   *
   * @returns {readonly BarListItem[]} Rows.
   */
  private devices(pick: (row: SearchRow) => number): readonly BarListItem[] {
    const rows: readonly SearchRow[] = this.data().devices;
    const total: number = rows.reduce((sum: number, row: SearchRow): number => sum + pick(row), 0);
    const rank = (row: SearchRow): number => {
      const index: number = SEO_DEVICE_ORDER.indexOf(row.key.toLowerCase());
      return index < 0 ? SEO_DEVICE_ORDER.length : index;
    };
    return [...rows]
      .sort((a: SearchRow, b: SearchRow): number => rank(a) - rank(b))
      .map((row: SearchRow): BarListItem => {
        const value: number = pick(row);
        return {
          key: row.key,
          label: SEO_DEVICE_LABELS[row.key.toLowerCase()] ?? row.key,
          value,
          display:
            total > 0
              ? `${this.format.count(value)} · ${this.format.percent(value / total)}`
              : this.format.count(value),
        };
      });
  }

  /**
   * Method columns
   * @method columns
   *
   * @description
   * Columns of a top list: its name, then clicks, impressions, CTR and position, each sortable on
   * its raw value (a position of 0, without impressions, sorts last).
   *
   * @param {string} header - Heading of the name column.
   * @param {(row: SearchRow) => string} name - Name of a row.
   *
   * @returns {readonly DataTableColumn<SearchRow>[]} Columns.
   */
  private columns(
    header: string,
    name: (row: SearchRow) => string,
  ): readonly DataTableColumn<SearchRow>[] {
    const format: SeoFormatter = this.format;
    return [
      {
        id: 'key',
        header,
        cell: name,
        sortable: true,
        width: 200,
        minWidth: 160,
        maxWidth: 1200,
        class: 'truncate',
      },
      {
        id: 'clicks',
        width: 80,
        maxWidth: 180,
        header: $localize`:@@admin.dashboard.searchConsole.clicks:Clics`,
        cell: (row: SearchRow): string => format.count(row.clicks),
        sortValue: (row: SearchRow): number => row.clicks,
        sortable: true,
        align: 'end',
        class: 'tabular-nums',
      },
      {
        id: 'impressions',
        width: 112,
        maxWidth: 220,
        header: $localize`:@@admin.dashboard.searchConsole.impressions:Impressions`,
        cell: (row: SearchRow): string => format.count(row.impressions),
        sortValue: (row: SearchRow): number => row.impressions,
        sortable: true,
        align: 'end',
        class: 'tabular-nums',
      },
      {
        id: 'ctr',
        width: 80,
        maxWidth: 180,
        header: $localize`:@@admin.dashboard.searchConsole.ctr:CTR`,
        cell: (row: SearchRow): string => format.percent(row.ctr),
        sortValue: (row: SearchRow): number => row.ctr,
        sortable: true,
        align: 'end',
        class: 'tabular-nums',
      },
      {
        id: 'position',
        width: 96,
        maxWidth: 180,
        header: $localize`:@@admin.dashboard.searchConsole.positionShort:Position`,
        cell: (row: SearchRow): string => (row.position > 0 ? format.decimal(row.position) : '—'),
        sortValue: (row: SearchRow): number | null => (row.position > 0 ? row.position : null),
        sortable: true,
        align: 'end',
        class: 'tabular-nums',
      },
    ];
  }
  // #endregion
}

import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
  type InputSignal,
  type InputSignalWithTransform,
  type Signal,
} from '@angular/core';
import { cn } from '@internal/ui/lib/class-names/class-names.utils';
import { CHART_EMPTY_CLASSES } from '@internal/ui/lib/chart/constants/chart-tone.constants';
import type { BarListItem } from '@internal/ui/lib/chart/models/chart/bar-list-item.interface';

/**
 * Interface BarListRow
 *
 * @description
 * A row with its bar width in percent of the largest value.
 */
interface BarListRow {
  readonly item: BarListItem;
  readonly width: number;
}

/**
 * Component BarListComponent
 * @class BarListComponent
 *
 * @description
 * Horizontal bars of one measure over named categories (pages, queries, channels, devices): 32 px rows
 * printing the name and the formatted value over a quiet bar whose length is relative to the largest
 * row. Every value is printed, so the bar only helps comparing: it stays neutral and needs no tooltip.
 * The list is named by `label` and keeps the given order (rank it before). `stale` dims the previous
 * rows while the data reloads.
 */
@Component({
  selector: 'ui-bar-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'classes()',
    '[attr.data-stale]': 'stale() ? "" : null',
    'data-slot': 'bar-list',
  },
  template: `
    @if (empty()) {
      <p [class]="emptyClasses">{{ emptyLabel() }}</p>
    } @else {
      <ul class="flex flex-col gap-1" [attr.aria-label]="label()">
        @for (row of rows(); track row.item.key) {
          <li
            class="relative isolate flex h-8 items-center justify-between gap-4 px-2.5 text-[13px]/5"
          >
            @if (row.width > 0) {
              <span
                class="absolute inset-y-0 start-0 -z-1 min-w-1 rounded-sm bg-surface-selected"
                data-slot="bar-list-bar"
                aria-hidden="true"
                [style.width.%]="row.width"
              ></span>
            }
            <span class="min-w-0 truncate text-fg" [title]="row.item.label">{{
              row.item.label
            }}</span>
            <span class="shrink-0 text-fg-muted tabular-nums">{{ row.item.display }}</span>
          </li>
        }
      </ul>
    }
  `,
})
export class BarListComponent {
  // #region Properties
  /**
   * Property items
   * @readonly
   *
   * @description
   * Rows in display order.
   *
   * @type {InputSignal<readonly BarListItem[]>}
   */
  public readonly items: InputSignal<readonly BarListItem[]> =
    input.required<readonly BarListItem[]>();

  /**
   * Property label
   * @readonly
   *
   * @description
   * Accessible name of the list (« Sessions par canal »).
   *
   * @type {InputSignal<string>}
   */
  public readonly label: InputSignal<string> = input.required<string>();

  /**
   * Property stale
   * @readonly
   *
   * @description
   * Whether the data is being replaced: the rows stay, dimmed.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly stale: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /** Note shown in place of the chart when it has nothing to draw. */
  public readonly emptyLabel: InputSignal<string> = input<string>(
    $localize`:@@ui.chart.empty:Aucune donnée à afficher.`,
  );

  /** Whether there is nothing to draw: the empty note keeps the chart's room instead. */
  protected readonly empty: Signal<boolean> = computed<boolean>(
    (): boolean => this.items().length === 0,
  );

  protected readonly emptyClasses: string = cn(CHART_EMPTY_CLASSES, 'h-24');

  /**
   * Property class
   * @readonly
   *
   * @description
   * Additional utility classes merged on the host.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property rows
   * @readonly
   *
   * @description
   * Rows with their bar widths; every bar is zero when every value is.
   *
   * @type {Signal<readonly BarListRow[]>}
   */
  protected readonly rows: Signal<readonly BarListRow[]> = computed<readonly BarListRow[]>(
    (): readonly BarListRow[] => {
      const items: readonly BarListItem[] = this.items();
      const max: number = Math.max(0, ...items.map((item: BarListItem): number => item.value));
      return items.map((item: BarListItem): BarListRow => ({
        item,
        width: max > 0 ? (Math.max(0, item.value) / max) * 100 : 0,
      }));
    },
  );

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Host classes: a block, dimmed while stale.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>((): string =>
    cn(
      'block min-w-0 transition-opacity duration-(--dur-pop) data-stale:opacity-50 motion-reduce:transition-none',
      this.class(),
    ),
  );
  // #endregion
}

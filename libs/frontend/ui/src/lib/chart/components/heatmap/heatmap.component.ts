import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  inject,
  input,
  signal,
  viewChild,
  type InputSignal,
  type InputSignalWithTransform,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { cn } from '@internal/ui/lib/class-names/class-names.utils';
import {
  CHART_EMPTY_FILL,
  CHART_HEAT_STEPS,
  CHART_EMPTY_CLASSES,
} from '@internal/ui/lib/chart/constants/chart-tone.constants';
import type {
  HeatmapCell,
  HeatmapRow,
} from '@internal/ui/lib/chart/models/chart/heatmap-row.interface';
import { RenderIdService } from '@internal/ui/lib/render-id/render-id.service';

/** A slot of the grid as drawn. */
interface Slot {
  readonly column: number;
  readonly cell: HeatmapCell | null;
  readonly classes: string;
}

/** Named column under the grid. */
interface AxisLabel {
  readonly index: number;
  readonly label: string;
  /** Grid area from its column to the end of the grid. */
  readonly area: string;
  /** Left out for want of room between its neighbours. */
  readonly skipped: boolean;
}

/** Smallest space between two column labels, in pixels. */
const LABEL_GAP: number = 8;

/** Box the hover bubble is centred in, in pixels from the frame. */
interface Bubble {
  readonly left: number;
  readonly width: number;
  readonly top: number;
  /** In the right half of the frame: a bubble wider than its box then grows to the left. */
  readonly reversed: boolean;
}

/** A row of the grid as drawn. */
interface Line {
  readonly index: number;
  readonly row: HeatmapRow;
  readonly slots: readonly Slot[];
}

/**
 * Component HeatmapComponent
 * @class HeatmapComponent
 *
 * @description
 * A grid of magnitudes (a calendar of days by weekday): thin cells in one grey, in four steps spread
 * between the smallest and the largest value (CHART_HEAT_STEPS) so that days close to each other still
 * read apart, a measured zero and a slot outside the window on the empty surface, a "less / more" scale
 * legend, and a bubble above the hovered or focused cell that names it (arrows move it on the focused
 * grid, a live region announces it). The bubble and the column labels never leave the grid's width, and
 * a narrow grid names one label in two, three or more rather than printing them over each other. The
 * values stay in a table view.
 */
@Component({
  selector: 'ui-heatmap',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'classes()',
    '[attr.data-stale]': 'stale() ? "" : null',
    'data-slot': 'heatmap',
  },
  template: `
    @if (empty()) {
      <p [class]="emptyClasses">{{ emptyLabel() }}</p>
    } @else {
      <!-- The positioning box of the bubble: the cells' offsets are measured from it. -->
      <div #frame class="relative">
        <div
          [class]="gridClasses()"
          tabindex="0"
          role="group"
          [attr.aria-label]="label()"
          [attr.aria-describedby]="hintId"
          [style.grid-template-columns]="template()"
          (pointerleave)="pointerLeft()"
          (focus)="focusEntered()"
          (blur)="focusLeft()"
          (keydown)="keyPressed($event)"
        >
          @for (line of lines(); track line.row.key) {
            <span
              class="flex items-center pe-2 text-xs/4 whitespace-nowrap text-fg-faint"
              aria-hidden="true"
              >{{ line.row.label }}</span
            >
            @for (slot of line.slots; track slot.column) {
              <span
                data-slot="heatmap-cell"
                [class]="slot.classes"
                aria-hidden="true"
                [attr.data-row]="line.index"
                [attr.data-column]="slot.column"
                (pointerenter)="pointerEntered(line.index, slot.column)"
              ></span>
            }
          }
          <!--
            A label starts on its column; without room for that before the end of the grid, it loses its
            auto margin and ends there.
          -->
          @for (column of axisLabels(); track column.index) {
            <span
              class="pointer-events-none flex min-w-0 flex-row-reverse pt-1 text-xs/4 whitespace-nowrap text-fg-faint"
              data-slot="heatmap-column-label"
              aria-hidden="true"
              [class.invisible]="column.skipped"
              [style.grid-area]="column.area"
            >
              <span class="me-auto shrink-0">{{ column.label }}</span>
            </span>
          }
        </div>

        <!--
          Above the active cell, centred on it; the live region announces it. The outer box is centred
          on the cell and stops at the nearest side of the frame. A bubble wider than it loses its auto
          margins and starts from that side, so it never leaves the frame.
        -->
        @if (activeCell(); as cell) {
          @if (bubble(); as at) {
            <span
              class="pointer-events-none absolute z-10 flex -translate-y-[calc(100%+6px)]"
              [class.flex-row-reverse]="at.reversed"
              [style.left.px]="at.left"
              [style.top.px]="at.top"
              [style.width.px]="at.width"
            >
              <span
                data-slot="heatmap-tooltip"
                class="mx-auto max-w-xs shrink-0 rounded-md border border-border-control bg-surface-float px-2.5 py-1.5 text-[0.8125rem]/5 whitespace-nowrap text-fg-muted shadow-float"
                aria-hidden="true"
              >
                <span class="font-medium text-fg tabular-nums">{{ cell.display }}</span>
                {{ cell.label }}
              </span>
            </span>
          }
        }
      </div>

      <div class="mt-3 flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
        <p class="sr-only" aria-live="polite">
          @if (activeCell(); as cell) {
            {{ cell.display }} {{ cell.label }}
          }
        </p>
        <span class="flex items-center gap-1.5 text-xs/4 text-fg-faint" aria-hidden="true">
          {{ lessLabel() }}
          @for (step of steps; track step) {
            <span [class]="step"></span>
          }
          {{ moreLabel() }}
        </span>
      </div>

      <span class="sr-only" [id]="hintId">{{ keyboardHint() }}</span>

      <!-- A table grows past the 1 px of sr-only: the wrapper is the hidden box. -->
      <div class="sr-only">
        <table>
          <caption>
            {{
              label()
            }}
          </caption>
          <tbody>
            @for (row of rows(); track row.key) {
              @for (cell of row.cells; track $index) {
                @if (cell) {
                  <tr>
                    <th scope="row">{{ cell.label }}</th>
                    <td>{{ cell.display }}</td>
                  </tr>
                }
              }
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class HeatmapComponent {
  // #region Properties
  /** Rows in display order, each with one slot per column. */
  public readonly rows: InputSignal<readonly HeatmapRow[]> =
    input.required<readonly HeatmapRow[]>();

  /** Column labels under the grid; an empty string leaves a column unnamed. */
  public readonly columns: InputSignal<readonly string[]> = input.required<readonly string[]>();

  /** Name of the grid and caption of its table view. */
  public readonly label: InputSignal<string> = input.required<string>();

  /** Low end of the scale legend. */
  public readonly lessLabel: InputSignal<string> = input<string>($localize`:@@ui.chart.less:Moins`);

  /** High end of the scale legend. */
  public readonly moreLabel: InputSignal<string> = input<string>($localize`:@@ui.chart.more:Plus`);

  /** Description of the keyboard model, read with the focused grid. */
  public readonly keyboardHint: InputSignal<string> = input<string>(
    $localize`:@@ui.chart.heatmapKeyboardHint:Flèches pour parcourir les cases.`,
  );

  /** Dims the grid while newer values load, without moving it. */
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
    (): boolean =>
      !this.rows().some((row: HeatmapRow): boolean =>
        row.cells.some((cell: HeatmapCell | null): boolean => cell !== null),
      ),
  );

  protected readonly emptyClasses: string = cn(CHART_EMPTY_CLASSES, 'h-40');

  /** Extra host classes. */
  public readonly class: InputSignal<string> = input<string>('');

  protected readonly hintId: string = inject<RenderIdService>(RenderIdService).next('ui-heatmap-');

  /** Swatches of the scale legend. */
  protected readonly steps: readonly string[] = [CHART_EMPTY_FILL, ...CHART_HEAT_STEPS].map(
    (step: string): string => cn('size-2.5 rounded-2xs', step),
  );

  /** Row and column of the active slot. */
  protected readonly active: WritableSignal<{ row: number; column: number } | null> = signal<{
    row: number;
    column: number;
  } | null>(null);

  private readonly width: Signal<number> = computed<number>((): number =>
    Math.max(
      this.columns().length,
      ...this.rows().map((row: HeatmapRow): number => row.cells.length),
    ),
  );

  /**
   * Label gutter as wide as its labels, then equal columns sharing the full width; the 16 px row
   * height stays fixed, so a short window draws wide cells rather than oversized squares.
   */
  protected readonly template: Signal<string> = computed<string>(
    (): string => `max-content repeat(${this.width()}, minmax(0, 1fr))`,
  );

  /** Smallest and largest measured values above zero, the ends of the ramp. */
  private readonly bounds: Signal<{ readonly min: number; readonly max: number }> = computed(
    (): { min: number; max: number } => {
      const values: number[] = this.rows().flatMap((row: HeatmapRow): number[] =>
        row.cells
          .map((cell: HeatmapCell | null): number => cell?.value ?? 0)
          .filter((value: number): boolean => value > 0),
      );
      return { min: Math.min(...values), max: Math.max(...values) };
    },
  );

  protected readonly lines: Signal<readonly Line[]> = computed<readonly Line[]>(
    (): readonly Line[] => {
      const active: { row: number; column: number } | null = this.active();
      return this.rows().map((row: HeatmapRow, index: number): Line => ({
        index,
        row,
        slots: Array.from({ length: this.width() }, (_: unknown, column: number): Slot => {
          const cell: HeatmapCell | null = row.cells[column] ?? null;
          const current: boolean = active?.row === index && active.column === column;
          return {
            column,
            cell,
            classes: cn(
              // Square between 12 and 20 px, the height it keeps when its column is narrower or wider.
              'aspect-square max-h-5 min-h-3 w-full min-w-0 self-center rounded-2xs',
              cell === null ? CHART_EMPTY_FILL : this.step(cell.value),
              // Raised above the following cells, which would otherwise paint over its ring.
              current && 'relative z-1 ring-2 ring-fg ring-offset-1 ring-offset-surface-raised',
            ),
          };
        }),
      }));
    },
  );

  /** A year of weeks draws closer on a phone, where the gaps would take most of the width. */
  protected readonly gridClasses: Signal<string> = computed<string>((): string =>
    cn(
      'grid gap-0.75 rounded-xs outline-2 outline-offset-4 outline-transparent focus-visible:outline-accent/55',
      this.width() > 26 && '@max-[640px]:gap-x-px',
    ),
  );

  /** One named column in how many keeps its label, for want of room (`measureLabels`). */
  private readonly labelStride: WritableSignal<number> = signal<number>(1);

  /** Named columns, on the row under the cells; the label gutter is the first column of the grid. */
  protected readonly axisLabels: Signal<readonly AxisLabel[]> = computed<readonly AxisLabel[]>(
    (): readonly AxisLabel[] => {
      const row: number = this.rows().length + 1;
      const stride: number = this.labelStride();
      return this.columns()
        .flatMap((label: string, index: number): { index: number; label: string }[] =>
          label === '' ? [] : [{ index, label }],
        )
        .map((column: { index: number; label: string }, rank: number): AxisLabel => ({
          ...column,
          area: `${row} / ${column.index + 2} / auto / -1`,
          skipped: rank % stride !== 0,
        }));
    },
  );

  protected readonly activeCell: Signal<HeatmapCell | null> = computed<HeatmapCell | null>(
    (): HeatmapCell | null => {
      const active: { row: number; column: number } | null = this.active();
      return active ? (this.rows()[active.row]?.cells[active.column] ?? null) : null;
    },
  );

  protected readonly classes: Signal<string> = computed<string>((): string =>
    cn(
      'block min-w-0 transition-opacity duration-(--dur-pop) data-stale:opacity-50 motion-reduce:transition-none',
      this.class(),
    ),
  );

  private readonly focused: WritableSignal<boolean> = signal<boolean>(false);

  private readonly frame: Signal<ElementRef<HTMLElement> | undefined> =
    viewChild<ElementRef<HTMLElement>>('frame');

  /**
   * Box of the bubble in the frame, measured when the cell becomes active: centred on the cell, as wide
   * as the nearest side of the frame allows, 6 px above the cell.
   */
  protected readonly bubble: Signal<Bubble | null> = computed<Bubble | null>((): Bubble | null => {
    const active: { row: number; column: number } | null = this.active();
    const frame: HTMLElement | undefined = this.frame()?.nativeElement;
    if (!active || !frame) return null;
    const cell: HTMLElement | null = frame.querySelector<HTMLElement>(
      `[data-row="${active.row}"][data-column="${active.column}"]`,
    );
    if (!cell) return null;
    const center: number = cell.offsetLeft + cell.offsetWidth / 2;
    const room: number = Math.min(center, frame.clientWidth - center);
    return {
      left: center - room,
      width: room * 2,
      top: cell.offsetTop,
      reversed: center > frame.clientWidth / 2,
    };
  });

  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  // #endregion

  // #region Constructor
  /** Thins the column labels out after each change of the columns or of the chart's width. */
  public constructor() {
    afterRenderEffect({
      read: (): void => {
        this.columns();
        this.measureLabels();
      },
    });
    const destroyRef: DestroyRef = inject<DestroyRef>(DestroyRef);
    afterNextRender((): void => {
      if (typeof ResizeObserver === 'undefined') return;
      const observer: ResizeObserver = new ResizeObserver((): void => this.measureLabels());
      observer.observe(this.host);
      destroyRef.onDestroy((): void => observer.disconnect());
    });
  }
  // #endregion

  // #region Methods
  protected pointerEntered(row: number, column: number): void {
    this.active.set({ row, column });
  }

  protected pointerLeft(): void {
    if (!this.focused()) this.active.set(null);
  }

  /**
   * Method focusEntered
   * @method focusEntered
   *
   * @description
   * Activates the last measured cell, the most recent day of a calendar.
   *
   * @returns {void}
   */
  protected focusEntered(): void {
    this.focused.set(true);
    if (this.active() !== null) return;
    const width: number = this.width();
    for (let column: number = width - 1; column >= 0; column--) {
      for (let row: number = this.rows().length - 1; row >= 0; row--) {
        if (this.rows()[row]?.cells[column]) {
          this.active.set({ row, column });
          return;
        }
      }
    }
  }

  protected focusLeft(): void {
    this.focused.set(false);
    this.active.set(null);
  }

  /**
   * Method keyPressed
   * @method keyPressed
   *
   * @description
   * Moves the active slot one row or column with the arrows; Escape clears it.
   *
   * @param {KeyboardEvent} event - Key on the focused grid.
   * @returns {void}
   */
  protected keyPressed(event: KeyboardEvent): void {
    const current: { row: number; column: number } | null = this.active();
    if (event.key === 'Escape') {
      event.preventDefault();
      this.active.set(null);
      return;
    }
    const moves: Readonly<Record<string, readonly [number, number]>> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const move: readonly [number, number] | undefined = moves[event.key];
    if (!move || !current) return;
    event.preventDefault();
    this.active.set({
      row: Math.min(this.rows().length - 1, Math.max(0, current.row + move[0])),
      column: Math.min(this.width() - 1, Math.max(0, current.column + move[1])),
    });
  }

  /**
   * Method measureLabels
   *
   * @description
   * Finds the smallest stride at which no kept label touches the next one, each label ending at the
   * edge of the grid at the latest. Skipped labels stay in the grid, so that they can be measured again.
   *
   * @returns {void}
   */
  private measureLabels(): void {
    const frame: HTMLElement | undefined = this.frame()?.nativeElement;
    if (!frame || frame.clientWidth === 0) return;
    const labels: { start: number; end: number }[] = Array.from(
      frame.querySelectorAll<HTMLElement>('[data-slot="heatmap-column-label"]'),
      (label: HTMLElement): { start: number; end: number } => {
        const width: number = label.firstElementChild?.getBoundingClientRect().width ?? 0;
        const start: number = Math.min(label.offsetLeft, frame.clientWidth - width);
        return { start, end: start + width };
      },
    );
    let stride: number = 1;
    while (
      stride < labels.length &&
      labels.some((label: { end: number }, rank: number): boolean => {
        const next: { start: number } | undefined = labels[rank + stride];
        return rank % stride === 0 && !!next && label.end + LABEL_GAP > next.start;
      })
    )
      stride++;
    this.labelStride.set(stride);
  }

  /** Ramp step of a value between the bounds, the strongest when all are equal; zero stays empty. */
  private step(value: number): string {
    if (value <= 0) return CHART_EMPTY_FILL;
    const { min, max } = this.bounds();
    const last: number = CHART_HEAT_STEPS.length - 1;
    const index: number =
      max > min ? Math.min(last, Math.floor(((value - min) / (max - min)) * (last + 1))) : last;
    return CHART_HEAT_STEPS[index] ?? CHART_EMPTY_FILL;
  }
  // #endregion
}

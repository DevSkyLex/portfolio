import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';
import type { TimelineStep } from '@vfortin/content-web-model';
import { TechListComponent } from '@internal/content-web-ui/lib/tech/components/tech-list/tech-list.component';
import { TimelineCurveComponent } from '@internal/content-web-ui/lib/timeline/components/timeline-curve/timeline-curve.component';
import { TimelineDotComponent } from '@internal/content-web-ui/lib/timeline/components/timeline-dot/timeline-dot.component';
import { TimelineKeyComponent } from '@internal/content-web-ui/lib/timeline/components/timeline-key/timeline-key.component';
import { TimelineRailComponent } from '@internal/content-web-ui/lib/timeline/components/timeline-rail/timeline-rail.component';

/** Room above a step, by where its line comes from: a wide page keeps its key clear of a junction. */
const ABOVE = {
  /** The curve that opens a branch. */
  fork: '@min-[72.5rem]:pt-0',
  /** The trunk, beside the start of a branch. */
  split: '@min-[72.5rem]:pt-18',
  /** Another step or period, or the end of the graph. */
  rest: '',
} as const;

/** Room under it, by where its line goes. */
const BELOW = {
  /** The curve that closes a branch. */
  join: 'min-h-44 @min-[72.5rem]:min-h-0 @min-[72.5rem]:pb-0',
  /** The trunk, beside the trainings held during the step, which only a phone draws under it. */
  through: 'min-h-48 @min-[72.5rem]:pb-18',
  rest: 'min-h-48',
} as const;

/**
 * Component TimelineEntryComponent
 * @class TimelineEntryComponent
 *
 * @description
 * One step of the graph: its part of a line, its key on it and its words beside them. A step without a logo
 * is a plain dot on the line, like a commit. On a phone the lines run on the left and the words stand under
 * the key; from 1160 px of the section the key is on the line and the words face its middle.
 */
@Component({
  selector: 'content-timeline-entry',
  imports: [
    TechListComponent,
    TimelineCurveComponent,
    TimelineDotComponent,
    TimelineKeyComponent,
    TimelineRailComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'relative grid flex-1 content-start items-start py-9 ps-(--lane) @min-[40rem]:grid-cols-[var(--key)_minmax(0,1fr)] @min-[40rem]:gap-x-8 @min-[72.5rem]:content-center @min-[72.5rem]:items-center @min-[72.5rem]:ps-0',
    '[class]': 'layout()',
  },
  template: `
    <content-timeline-rail class="top-0" [class]="rail()" />
    @if (step().logo; as logo) {
      <content-timeline-curve
        class="top-[calc(var(--mid)-36px)] @min-[72.5rem]:hidden"
        [class]="line() === 'trunk' ? 'left-[3px]' : 'left-[25px]'"
        [shape]="line() === 'trunk' ? 'part' : 'twig'"
      />
      <content-timeline-key
        class="@min-[72.5rem]:row-start-1"
        [class.@min-[72.5rem]:col-start-2]="side() === 'start'"
        [logo]="logo"
      />
    } @else {
      <content-timeline-dot
        class="absolute top-[calc(var(--mid)-12px)] size-6 @min-[72.5rem]:relative @min-[72.5rem]:inset-auto @min-[72.5rem]:row-start-1 @min-[72.5rem]:justify-self-center"
        [class]="dot()"
      />
    }
    <div
      class="flex flex-col items-start wrap-anywhere @min-[40rem]:col-start-2 @min-[72.5rem]:row-start-1"
      [class.mt-6]="step().logo"
      [class.@min-[40rem]:mt-0]="step().logo"
      [class.@min-[72.5rem]:col-start-1]="side() === 'start'"
    >
      <h3 class="font-display text-d3 text-balance text-fg">{{ step().title }}</h3>
      <p class="mt-1 text-body text-balance text-fg">{{ step().place }}</p>
      <p class="text-body text-fg-muted">{{ kind() }}, {{ step().dateLabel }}</p>
      <p class="mt-3 max-w-[58ch] text-body text-pretty text-fg-muted">{{ step().description }}</p>
      @if (step().techs.length > 0) {
        <content-tech-list class="mt-4" [techs]="step().techs" />
      }
    </div>
  `,
})
export class TimelineEntryComponent {
  // #region Properties
  public readonly step: InputSignal<TimelineStep> = input.required<TimelineStep>();

  /** Name of the kind of the step, « Expérience » or « Formation ». */
  public readonly kind: InputSignal<string> = input.required<string>();

  /** Line that carries the step. */
  public readonly line: InputSignal<'trunk' | 'branch'> = input<'trunk' | 'branch'>('trunk');

  /** Side of the line where the words stand on a wide page. */
  public readonly side: InputSignal<'start' | 'end'> = input<'start' | 'end'>('start');

  public readonly head: InputSignal<keyof typeof ABOVE> = input<keyof typeof ABOVE>('rest');

  public readonly tail: InputSignal<keyof typeof BELOW> = input<keyof typeof BELOW>('rest');

  /** Columns, room around the step, and middle of its key or of its dot on a phone. */
  protected readonly layout: Signal<string> = computed<string>((): string =>
    [
      this.side() === 'start'
        ? '@min-[72.5rem]:grid-cols-[minmax(0,1fr)_var(--key)] @min-[72.5rem]:gap-x-14'
        : '@min-[72.5rem]:grid-cols-[var(--key)_minmax(0,1fr)] @min-[72.5rem]:gap-x-12',
      ABOVE[this.head()],
      BELOW[this.tail()],
      this.step().logo ? '[--mid:84px]' : '[--mid:51px]',
    ].join(' '),
  );

  /** Place of the line: beside the words on a phone, on the middle of the key on a wide page. */
  protected readonly rail: Signal<string> = computed<string>((): string =>
    [
      this.line() === 'trunk' ? 'left-0' : 'left-[22px]',
      this.side() === 'start'
        ? '@min-[72.5rem]:right-[calc(var(--key)/2-3px)] @min-[72.5rem]:left-auto'
        : '@min-[72.5rem]:left-[calc(var(--key)/2-3px)]',
      this.tail() === 'join' ? 'bottom-[77px] @min-[72.5rem]:bottom-0' : 'bottom-0',
    ].join(' '),
  );

  protected readonly dot: Signal<string> = computed<string>((): string =>
    [
      this.line() === 'trunk' ? '-left-[9px]' : 'left-[13px]',
      this.side() === 'start' ? '@min-[72.5rem]:col-start-2' : '',
    ].join(' '),
  );
  // #endregion
}

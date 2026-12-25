import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  type InputSignal,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import type { TimelineStep } from '@vfortin/content-web-model';
import { MotionService } from '@vfortin/ui';
import { TimelineCurveComponent } from '@internal/content-web-ui/lib/timeline/components/timeline-curve/timeline-curve.component';
import { TimelineEndComponent } from '@internal/content-web-ui/lib/timeline/components/timeline-end/timeline-end.component';
import { TimelineEntryComponent } from '@internal/content-web-ui/lib/timeline/components/timeline-entry/timeline-entry.component';
import { TimelineRailComponent } from '@internal/content-web-ui/lib/timeline/components/timeline-rail/timeline-rail.component';
import type { TimelineGroup } from '@internal/content-web-ui/lib/timeline/models/timeline-group/timeline-group.interface';
import { timelineGroups } from '@internal/content-web-ui/lib/timeline/utils/timeline-groups/timeline-groups.utils';

/** Time the ink takes to run down the whole graph, in milliseconds. */
const RUN: number = 1500;

/**
 * Component TimelineComponent
 * @class TimelineComponent
 *
 * @description
 * Education and experience as the graph of a git client (D59): the experiences on the trunk, the trainings
 * held during them on a branch that leaves it and comes back, each with its logo on a key. All the words are
 * always there, the experiences of a period then its trainings, between a ring for today and one for the year of
 * the first step.
 *
 * The graph is laid out in CSS and the server renders it whole, on a pale track. In the browser one ink, the colour of
 * the brand for every line, runs down it once when the section shows.
 */
@Component({
  selector: 'content-timeline',
  imports: [
    TimelineCurveComponent,
    TimelineEndComponent,
    TimelineEntryComponent,
    TimelineRailComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    // One grid in pixels, like the lines, whatever the size of the reader's font.
    class:
      'isolate block [--spacing:4px] [--key:96px] [--lane:48px] [--line:6px] [--trunk:3px] @min-[72.5rem]:[--key:140px]',
    '[class]': 'layout()',
    '[style.--stroke]': "drawn() ? 'var(--brand)' : 'transparent'",
  },
  templateUrl: './timeline.component.html',
})
export class TimelineComponent {
  // #region Properties
  /** Steps in any order. */
  public readonly steps: InputSignal<readonly TimelineStep[]> =
    input.required<readonly TimelineStep[]>();

  public readonly educationLabel: InputSignal<string> = input.required<string>();

  public readonly experienceLabel: InputSignal<string> = input.required<string>();

  /** Words of the ring at the top. */
  public readonly todayLabel: InputSignal<string> = input.required<string>();

  /** Those of the owner in their place; null keeps `todayLabel`. */
  public readonly today: InputSignal<string | null> = input<string | null>(null);

  protected readonly groups: Signal<readonly TimelineGroup[]> = computed<readonly TimelineGroup[]>(
    (): readonly TimelineGroup[] => timelineGroups(this.steps()),
  );

  /** Year of the ring at the bottom, the one of the first step. */
  protected readonly firstYear: Signal<string> = computed<string>((): string =>
    String(Math.floor(Math.min(...this.steps().map((step: TimelineStep): number => step.start)))),
  );

  /**
   * Middle of the trunk on a wide page: near the middle of the section, between the experiences and the
   * trainings; without any experience, at the left edge.
   */
  protected readonly layout: Signal<string> = computed<string>((): string =>
    this.worked()
      ? '@min-[72.5rem]:[--trunk:calc(50%-32px-var(--key)/2)]'
      : '@min-[72.5rem]:[--trunk:calc(var(--key)/2)]',
  );

  /** Place of a trunk of trainings on a wide page: under the one of the experiences, their words on its right. */
  protected readonly trunkOfTrainings: Signal<string> = computed<string>((): string =>
    this.worked()
      ? '@min-[72.5rem]:col-span-2 @min-[72.5rem]:ms-[calc(50%-32px-var(--key))]'
      : '@min-[72.5rem]:col-span-2',
  );

  private readonly worked: Signal<boolean> = computed<boolean>((): boolean =>
    this.steps().some((step: TimelineStep): boolean => step.kind === 'experience'),
  );

  /** Whether the section was seen: the ink then covers the pale track. */
  protected readonly drawn: WritableSignal<boolean> = signal<boolean>(false);

  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private readonly injector: Injector = inject<Injector>(Injector);

  private readonly motion: MotionService = inject<MotionService>(MotionService);
  // #endregion

  // #region Constructor
  public constructor() {
    const destroyed: DestroyRef = inject<DestroyRef>(DestroyRef);
    afterNextRender((): void => {
      if (typeof IntersectionObserver === 'undefined') return;
      const see: IntersectionObserver = new IntersectionObserver(
        (entries: IntersectionObserverEntry[]): void => {
          if (!entries.some((entry: IntersectionObserverEntry): boolean => entry.isIntersecting))
            return;
          see.disconnect();
          this.drawn.set(true);
          // In the same frame as the ink, so that it never shows whole before it runs.
          afterNextRender({ read: (): void => this.run() }, { injector: this.injector });
        },
        { rootMargin: '0px 0px -20% 0px' },
      );
      see.observe(this.host);
      destroyed.onDestroy((): void => see.disconnect());
    });
  }
  // #endregion

  // #region Methods
  protected kind(step: TimelineStep): string {
    return step.kind === 'education' ? this.educationLabel() : this.experienceLabel();
  }

  /** Uncovers the ink from the top to the bottom, once, and rings each key as it reaches it. */
  private run(): void {
    if (this.motion.less()) return;
    const graph: DOMRect = this.host.getBoundingClientRect();
    for (const part of this.host.querySelectorAll<HTMLElement>('[data-line], [data-light]')) {
      const { top, height }: DOMRect = part.getBoundingClientRect();
      if (height === 0) continue;
      const line: boolean = part.hasAttribute('data-line');
      part.animate?.(
        line
          ? [{ clipPath: 'inset(-1rem -1rem calc(100% + 1rem))' }, { clipPath: 'inset(-1rem)' }]
          : [{ opacity: 0 }, {}],
        {
          delay: ((top - graph.top) / graph.height) * RUN,
          duration: line ? (height / graph.height) * RUN : 400,
          fill: 'backwards',
        },
      );
    }
  }
  // #endregion
}

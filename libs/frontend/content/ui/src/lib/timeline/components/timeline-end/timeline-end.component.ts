import { ChangeDetectionStrategy, Component, input, type InputSignal } from '@angular/core';
import { TimelineCurveComponent } from '@internal/content-web-ui/lib/timeline/components/timeline-curve/timeline-curve.component';
import { TimelineDotComponent } from '@internal/content-web-ui/lib/timeline/components/timeline-dot/timeline-dot.component';
import { TimelineRailComponent } from '@internal/content-web-ui/lib/timeline/components/timeline-rail/timeline-rail.component';

/**
 * Component TimelineEndComponent
 * @class TimelineEndComponent
 *
 * @description
 * End of the trunk, a ring with its date beside it: today at the top (`open`), the year of the first step at
 * the bottom (`close`). It stands on the trunk (`--trunk`). Its date is 16 px from the ring on a wide page; on a
 * narrow one it starts where the words of every step do, 31 px away.
 */
@Component({
  selector: 'content-timeline-end',
  imports: [TimelineCurveComponent, TimelineDotComponent, TimelineRailComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'relative block',
    '[class]': "side() === 'close' ? 'pt-6 @min-[72.5rem]:pt-3' : '@min-[72.5rem]:pb-5'",
  },
  template: `
    <!-- Its end is hidden under the ring. -->
    <content-timeline-rail
      class="left-[calc(var(--trunk)-3px)]"
      [class]="side() === 'close' ? 'top-0 bottom-6' : 'top-6 bottom-0'"
    />
    <div
      class="relative flex min-h-7 items-center ps-(--lane) @min-[72.5rem]:ps-[calc(var(--trunk)+30px)]"
    >
      <content-timeline-curve
        class="left-(--trunk)"
        [class]="side() === 'close' ? 'bottom-1/2' : 'top-1/2'"
        [shape]="side() === 'close' ? 'arrive' : 'leave'"
      />
      <content-timeline-dot class="absolute left-[calc(var(--trunk)-14px)] size-7" />
      <p class="font-display text-d3 text-fg">{{ label() }}</p>
    </div>
  `,
})
export class TimelineEndComponent {
  // #region Properties
  public readonly side: InputSignal<'open' | 'close'> = input.required<'open' | 'close'>();

  public readonly label: InputSignal<string> = input.required<string>();
  // #endregion
}

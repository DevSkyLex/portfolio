import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';
import type { TimelineStep } from '@vfortin/content-web-model';
import { TechTagsComponent } from '@internal/content-web-ui/lib/tech/components/tech-tags/tech-tags.component';

/**
 * Component TimelineComponent
 * @class TimelineComponent
 *
 * @description
 * Education and experience in one list, latest first, the dates in their own column.
 */
@Component({
  selector: 'content-timeline',
  imports: [TechTagsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ol class="border-b border-border" role="list">
      @for (step of ordered(); track step.id) {
        <li
          class="grid grid-cols-[180px_minmax(0,1fr)] gap-x-6 gap-y-1 border-t border-border py-7 @max-[768px]:grid-cols-1 @max-[768px]:py-6"
        >
          <p class="text-[15px]/7 text-fg-muted">
            <span class="block">{{ step.dateLabel }}</span>
            <span class="block">{{
              step.kind === 'education' ? educationLabel() : experienceLabel()
            }}</span>
          </p>
          <div class="flex flex-col items-start">
            <h3 class="font-display text-d3 text-balance text-fg">{{ step.title }}</h3>
            <p class="text-body text-fg">{{ step.place }}</p>
            <p class="mt-2 max-w-[58ch] text-body text-pretty text-fg-muted">
              {{ step.description }}
            </p>
            @if (step.techs.length > 0) {
              <content-tech-tags class="mt-4" [techs]="step.techs" />
            }
          </div>
        </li>
      }
    </ol>
  `,
})
export class TimelineComponent {
  // #region Properties
  /** Steps in any order. */
  public readonly steps: InputSignal<readonly TimelineStep[]> =
    input.required<readonly TimelineStep[]>();

  public readonly educationLabel: InputSignal<string> = input.required<string>();

  public readonly experienceLabel: InputSignal<string> = input.required<string>();

  /** Latest start first; of two steps started together, the one that lasted longer first. */
  protected readonly ordered: Signal<readonly TimelineStep[]> = computed<readonly TimelineStep[]>(
    (): readonly TimelineStep[] =>
      [...this.steps()].sort(
        (a: TimelineStep, b: TimelineStep): number => b.start - a.start || b.end - a.end,
      ),
  );
  // #endregion
}

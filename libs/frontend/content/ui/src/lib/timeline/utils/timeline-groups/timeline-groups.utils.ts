import type { TimelineStep } from '@vfortin/content-web-model';
import type { TimelineGroup } from '@internal/content-web-ui/lib/timeline/models/timeline-group/timeline-group.interface';

/** Half a month, in years: a step that starts the day after another one ends does not overlap it. */
const TOLERANCE: number = 1 / 24;

/**
 * Function timelineGroups
 *
 * @description
 * Orders the steps, the last one finished first as on a résumé (of two finished together, the last one
 * started first), and gathers those that overlap in time, directly or through another one.
 *
 * @param {readonly TimelineStep[]} steps - Steps in any order.
 *
 * @returns {readonly TimelineGroup[]} Groups from the latest to the oldest.
 */
export function timelineGroups(steps: readonly TimelineStep[]): readonly TimelineGroup[] {
  const periods: TimelineStep[][] = [];
  let start: number = Number.NEGATIVE_INFINITY;
  for (const step of [...steps].sort(
    (a: TimelineStep, b: TimelineStep): number => b.end - a.end || b.start - a.start,
  )) {
    const period: TimelineStep[] | undefined = periods.at(-1);
    if (period && step.end - start > TOLERANCE) {
      period.push(step);
      start = Math.min(start, step.start);
    } else {
      periods.push([step]);
      start = step.start;
    }
  }
  return periods.map((period: TimelineStep[]): TimelineGroup => {
    const experiences: TimelineStep[] = period.filter(
      (step: TimelineStep): boolean => step.kind === 'experience',
    );
    const mixed: boolean = experiences.length > 0 && experiences.length < period.length;
    return {
      id: period[0]?.id ?? '',
      trunk: mixed ? experiences : period,
      branch: mixed
        ? period.filter((step: TimelineStep): boolean => step.kind === 'education')
        : [],
    };
  });
}

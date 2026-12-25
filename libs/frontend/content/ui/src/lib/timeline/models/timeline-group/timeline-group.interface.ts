import type { TimelineStep } from '@vfortin/content-web-model';

/**
 * Interface TimelineGroup
 * @interface TimelineGroup
 *
 * @description
 * Steps that overlap in time, laid on the two lines of the graph.
 */
export interface TimelineGroup {
  // #region Properties
  /** Id of its first step, stable while the content does not change. */
  readonly id: string;

  /** Steps of the main line: the experiences, or the trainings of a period without one. At least one. */
  readonly trunk: readonly TimelineStep[];

  /** Trainings held during these experiences, on their own line; empty in a group of one kind. */
  readonly branch: readonly TimelineStep[];
  // #endregion
}

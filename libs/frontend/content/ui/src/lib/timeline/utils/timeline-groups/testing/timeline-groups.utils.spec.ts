import type { TimelineStep } from '@vfortin/content-web-model';
import type { TimelineGroup } from '@internal/content-web-ui/lib/timeline/models/timeline-group/timeline-group.interface';
import { step } from '@internal/content-web-ui/lib/timeline/testing/timeline-steps';
import { timelineGroups } from '@internal/content-web-ui/lib/timeline/utils/timeline-groups/timeline-groups.utils';

/** Ids of the two lines of each group. */
function lines(steps: readonly TimelineStep[]): string[][][] {
  const ids = (line: readonly TimelineStep[]): string[] =>
    line.map(({ id }: TimelineStep): string => id);
  return timelineGroups(steps).map(({ trunk, branch }: TimelineGroup): string[][] => [
    ids(trunk),
    ids(branch),
  ]);
}

describe('timelineGroups', (): void => {
  it('puts the trainings held during a job on a branch, and what came before in another group', (): void => {
    expect(
      lines([
        step('job', 'experience', 2023 + 8 / 12, 2026 + 10 / 12),
        step('internship', 'experience', 2023 + 2 / 12, 2023 + 4 / 12),
        step('master', 'education', 2024 + 9 / 12, 2026 + 9 / 12),
        step('bachelor', 'education', 2023 + 9 / 12, 2024 + 7 / 12),
      ]),
    ).toEqual([
      [['job'], ['master', 'bachelor']],
      [['internship'], []],
    ]);
  });

  it('keeps the steps of one kind on the trunk, the last one finished first', (): void => {
    expect(
      lines([
        step('school', 'education', 2018, 2020),
        step('short', 'education', 2022, 2023),
        step('long', 'education', 2020, 2023),
      ]),
    ).toEqual([
      [['short', 'long'], []],
      [['school'], []],
    ]);
  });

  it('gathers two jobs that overlap the same diploma', (): void => {
    expect(
      lines([
        step('second', 'experience', 2025, 2026),
        step('first', 'experience', 2023, 2024),
        step('diploma', 'education', 2023.5, 2025.5),
      ]),
    ).toEqual([[['second', 'first'], ['diploma']]]);
  });

  it('separates two steps that follow each other, whatever the rounding of the months', (): void => {
    expect(
      lines([
        step('after', 'experience', 2023 + 7 / 12, 2024),
        step('before', 'education', 2022, 2023 + 6 / 12 + 1 / 12),
      ]),
    ).toHaveLength(2);
    expect(timelineGroups([])).toEqual([]);
  });
});

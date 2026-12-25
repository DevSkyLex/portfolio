import {
  chartCurve,
  type CurvePoint,
} from '@internal/ui/lib/chart/utils/chart-curve/chart-curve.utils';

/** Every ordinate written in a path, handles included. */
function ordinates(path: string): readonly number[] {
  return [...path.matchAll(/[\d.-]+ ([\d.-]+)/g)].map((match: RegExpExecArray): number =>
    Number(match[1]),
  );
}

describe('chartCurve', (): void => {
  it('draws nothing without a point and a move alone for one', (): void => {
    expect(chartCurve([])).toBe('');
    expect(chartCurve([{ x: 0, y: 40 }])).toBe('M0.00 40.00');
  });

  it('keeps a straight line straight', (): void => {
    expect(
      chartCurve([
        { x: 0, y: 0 },
        { x: 30, y: 30 },
        { x: 60, y: 60 },
      ]),
    ).toBe('M0.00 0.00 C10.00 10.00 20.00 20.00 30.00 30.00 C40.00 40.00 50.00 50.00 60.00 60.00');
  });

  it('is flat on a peak and never goes past the values', (): void => {
    const points: readonly CurvePoint[] = [100, 100, 20, 100, 60, 100, 100].map(
      (y: number, index: number): CurvePoint => ({ x: index * 100, y }),
    );
    const path: string = chartCurve(points);
    expect(path).toContain('C133.33 100.00 166.67 20.00 200.00 20.00 C233.33 20.00');
    expect(Math.min(...ordinates(path))).toBe(20);
    expect(Math.max(...ordinates(path))).toBe(100);
  });
});

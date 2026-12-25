/** Point of a curve, in the units of its view box. */
export interface CurvePoint {
  readonly x: number;
  readonly y: number;
}

/**
 * Function chartCurve
 *
 * @description
 * Path of a smooth curve through every point, that never goes past the values it links: a day at zero stays on the baseline
 * and a peak keeps its height (monotone cubic interpolation, Fritsch and Butland). The points come in the order of `x`.
 *
 * @param {readonly CurvePoint[]} points - Points, `x` growing.
 * @returns {string} SVG path; a move alone for one point, nothing for none.
 */
export function chartCurve(points: readonly CurvePoint[]): string {
  const [first, ...rest]: readonly CurvePoint[] = points;
  if (!first) return '';
  const slopes: readonly number[] = rest.map((point: CurvePoint, index: number): number => {
    const from: CurvePoint = points[index] ?? first;
    return (point.y - from.y) / (point.x - from.x);
  });
  const tangents: readonly number[] = points.map((_: CurvePoint, index: number): number =>
    tangent(slopes[index - 1], slopes[index]),
  );
  return rest.reduce(
    (path: string, to: CurvePoint, index: number): string => {
      const from: CurvePoint = points[index] ?? first;
      const third: number = (to.x - from.x) / 3;
      const near: string = pair(from.x + third, from.y + (tangents[index] ?? 0) * third);
      const far: string = pair(to.x - third, to.y - (tangents[index + 1] ?? 0) * third);
      return `${path} C${near} ${far} ${pair(to.x, to.y)}`;
    },
    `M${pair(first.x, first.y)}`,
  );
}

/** Slope of the curve on a point: the harmonic mean of its two sides, flat on a peak and in a dip. */
function tangent(before: number | undefined, after: number | undefined): number {
  if (before === undefined || after === undefined) return before ?? after ?? 0;
  return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
}

/** Coordinates of a path, to the hundredth. */
function pair(x: number, y: number): string {
  return `${x.toFixed(2)} ${y.toFixed(2)}`;
}

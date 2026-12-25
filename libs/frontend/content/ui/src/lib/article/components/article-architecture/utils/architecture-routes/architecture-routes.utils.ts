import type {
  ArchitectureBox,
  ArchitectureGroup,
  ArchitectureLink,
  ArchitectureNode,
} from '@vfortin/content-web-model';
import type { ArchitectureRoute } from '@internal/content-web-ui/lib/article/components/article-architecture/models/architecture-route/architecture-route.interface';

type Point = ArchitectureLink['points'][number];

/** Radius of the corners of a link, in px of the diagram. */
const CORNER: number = 10;

/** Arrow head in px: its length along the link, and half of its base. */
const HEAD = { length: 7, half: 3.5 } as const;

/** Rounds to a hundredth of a pixel, to keep the markup short. */
function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Point at `distance` px from `from` towards `to`. */
function towards(from: Point, to: Point, distance: number): Point {
  const length: number = Math.hypot(to[0] - from[0], to[1] - from[1]);
  if (length === 0) return from;
  const ratio: number = distance / length;
  return [round(from[0] + (to[0] - from[0]) * ratio), round(from[1] + (to[1] - from[1]) * ratio)];
}

/** Triangle whose tip is `tip`, on a link that comes from `from`. */
function head(tip: Point, from: Point): string {
  const base: Point = towards(tip, from, HEAD.length);
  const across: Point = [
    ((base[1] - tip[1]) / HEAD.length) * HEAD.half,
    ((tip[0] - base[0]) / HEAD.length) * HEAD.half,
  ];
  const left: string = `${round(base[0] + across[0])} ${round(base[1] + across[1])}`;
  const right: string = `${round(base[0] - across[0])} ${round(base[1] - across[1])}`;
  return `M${tip[0]} ${tip[1]}L${left}L${right}Z`;
}

/** Path through the points, whose corners are rounded as far as the segments around them allow. */
function line(points: readonly Point[]): string {
  return points
    .map((point: Point, index: number): string => {
      const before: Point | undefined = points[index - 1];
      const after: Point | undefined = points[index + 1];
      if (!before) return `M${point[0]} ${point[1]}`;
      if (!after) return `L${point[0]} ${point[1]}`;
      const radius: number = Math.min(
        CORNER,
        Math.hypot(point[0] - before[0], point[1] - before[1]) / 2,
        Math.hypot(point[0] - after[0], point[1] - after[1]) / 2,
      );
      const start: Point = towards(point, before, radius);
      const end: Point = towards(point, after, radius);
      return `L${start[0]} ${start[1]}Q${point[0]} ${point[1]} ${end[0]} ${end[1]}`;
    })
    .join('');
}

/** Whether a point is on the outline of a box, or inside it, within a pixel. */
function touches({ x, y, width, height }: ArchitectureBox, [left, top]: Point): boolean {
  return left >= x - 1 && left <= x + width + 1 && top >= y - 1 && top <= y + height + 1;
}

/**
 * Function architectureRoute
 *
 * @description
 * Draws a link of a laid out diagram. The cards at its ends are found by their place: the contract names
 * them by their label, which two cards may share.
 *
 * @param {ArchitectureLink} link - Link, of two points or more.
 * @param {readonly ArchitectureNode[]} nodes - Cards of the diagram.
 *
 * @returns {ArchitectureRoute} Paths and cards of the link.
 */
export function architectureRoute(
  link: ArchitectureLink,
  nodes: readonly ArchitectureNode[],
): ArchitectureRoute {
  const points: Point[] = [...link.points];
  const [first, second]: Point[] = points;
  const last: Point | undefined = points.at(-1);
  const beforeLast: Point | undefined = points.at(-2);
  if (!first || !second || !last || !beforeLast) return { line: '', heads: '', nodes: [] };
  const heads: string[] = [];
  // The line ends under the arrow head, which would otherwise show it on each side of its tip.
  if (link.ends !== 'none') {
    heads.push(head(last, beforeLast));
    points[points.length - 1] = towards(last, beforeLast, HEAD.length - 1);
  }
  if (link.ends === 'both') {
    heads.push(head(first, second));
    points[0] = towards(first, second, HEAD.length - 1);
  }
  return {
    line: line(points),
    heads: heads.join(''),
    nodes: nodes.flatMap((node: ArchitectureNode, index: number): number[] =>
      touches(node, first) || touches(node, last) ? [index] : [],
    ),
  };
}

/**
 * Function groupsAround
 *
 * @description
 * Groups that hold an element, found by their place, the innermost last.
 *
 * @param {ArchitectureBox} box - Card or group.
 * @param {readonly ArchitectureGroup[]} groups - Groups of the diagram.
 *
 * @returns {ArchitectureGroup[]} Groups around it, without itself.
 */
export function groupsAround(
  box: ArchitectureBox,
  groups: readonly ArchitectureGroup[],
): ArchitectureGroup[] {
  return groups
    .filter(
      (group: ArchitectureGroup): boolean =>
        group !== box &&
        touches(group, [box.x, box.y]) &&
        touches(group, [box.x + box.width, box.y + box.height]),
    )
    .sort(
      (a: ArchitectureGroup, b: ArchitectureGroup): number =>
        b.width * b.height - a.width * a.height,
    );
}

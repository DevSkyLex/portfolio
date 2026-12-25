import type {
  ArchitectureBox,
  ArchitectureGroup,
  ArchitectureLink,
  ArchitectureNode,
} from '@vfortin/content-web-model';
import type { ArchitectureRoute } from '@internal/content-web-ui/lib/article/components/article-architecture/models/architecture-route/architecture-route.interface';
import {
  architectureRoute,
  groupsAround,
} from '@internal/content-web-ui/lib/article/components/article-architecture/utils/architecture-routes/architecture-routes.utils';

function node(x: number, y: number): ArchitectureNode {
  return { label: 'API', note: null, icon: null, shape: 'card', x, y, width: 100, height: 60 };
}

function link(
  points: ArchitectureLink['points'],
  ends: ArchitectureLink['ends'] = 'to',
): ArchitectureLink {
  return { from: 'API', to: 'API', ends, style: 'solid', label: null, points };
}

function group(label: string, box: ArchitectureBox): ArchitectureGroup {
  return { label, icon: null, ...box };
}

describe('architectureRoute', (): void => {
  const nodes: readonly ArchitectureNode[] = [node(0, 0), node(200, 0), node(200, 200)];

  it('ends the line inside its arrow head and finds the cards at its ends', (): void => {
    expect(
      architectureRoute(
        link([
          [100, 30],
          [200, 30],
        ]),
        nodes,
      ),
    ).toEqual<ArchitectureRoute>({
      line: 'M100 30L194 30',
      heads: 'M200 30L193 33.5L193 26.5Z',
      nodes: [0, 1],
    });
  });

  it('draws a head at each end, or none', (): void => {
    const points: ArchitectureLink['points'] = [
      [100, 30],
      [200, 30],
    ];
    const both: ArchitectureRoute = architectureRoute(link(points, 'both'), nodes);
    expect(both.line).toBe('M106 30L194 30');
    expect(both.heads.match(/Z/g)).toHaveLength(2);
    const none: ArchitectureRoute = architectureRoute(link(points, 'none'), nodes);
    expect(none.line).toBe('M100 30L200 30');
    expect(none.heads).toBe('');
  });

  it('rounds the corners, less where a segment is short', (): void => {
    const route: ArchitectureRoute = architectureRoute(
      link(
        [
          [100, 30],
          [150, 30],
          [150, 42],
          [200, 42],
        ],
        'none',
      ),
      nodes,
    );
    expect(route.line).toBe('M100 30L144 30Q150 30 150 36L150 36Q150 42 156 42L200 42');
  });

  it('has no card for an end that stands on a group', (): void => {
    expect(
      architectureRoute(
        link([
          [100, 30],
          [180, 30],
        ]),
        nodes,
      ).nodes,
    ).toEqual([0]);
  });
});

describe('groupsAround', (): void => {
  const outer: ArchitectureGroup = group('VPS', { x: 0, y: 0, width: 400, height: 400 });
  const inner: ArchitectureGroup = group('Compose', { x: 20, y: 40, width: 200, height: 200 });
  const aside: ArchitectureGroup = group('Tiers', { x: 500, y: 0, width: 200, height: 200 });
  const groups: readonly ArchitectureGroup[] = [inner, aside, outer];

  it('lists the groups of a card from the outside, and none outside every group', (): void => {
    expect(groupsAround(node(40, 60), groups)).toEqual([outer, inner]);
    expect(groupsAround(node(250, 60), groups)).toEqual([outer]);
    expect(groupsAround(node(420, 60), groups)).toEqual([]);
  });

  it('does not count a group as its own', (): void => {
    expect(groupsAround(inner, groups)).toEqual([outer]);
    expect(groupsAround(outer, groups)).toEqual([]);
  });
});

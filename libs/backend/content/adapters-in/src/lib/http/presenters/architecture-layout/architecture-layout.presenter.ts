import type { ArchitectureBlockDto, ArchitecturePreviewDto } from '@vfortin/content-contracts';
import {
  type ArchitectureDiagram,
  type ArchitectureError,
  type ArchitectureGroup,
  type ArchitectureLink,
  type ArchitectureNode,
  type ArchitectureParse,
  parseArchitecture,
} from '@vfortin/content-domain';
import ELK, {
  type ElkEdgeSection,
  type ElkExtendedEdge,
  type ElkLabel,
  type ElkNode,
  type ElkPoint,
} from 'elkjs/lib/elk.bundled.js';

/**
 * Constant elk
 *
 * @description
 * Layout engine, the pure JavaScript bundle running in this process: no worker, no WebAssembly. It
 * never reaches the browser, the snapshot carries the coordinates (D40 architecture revision).
 */
const elk: InstanceType<typeof ELK> = new ELK();

/**
 * Constant NODE
 *
 * @description
 * Card measures in px: a 20 px icon then the texts, a 14 px name over a 12 px note.
 */
const NODE = { height: 56, minWidth: 144, padding: 14, icon: 32 } as const;

/**
 * Constant GROUP
 *
 * @description
 * Group measures in px: the title, 12 px text after an optional 16 px icon, sits in the top padding.
 */
const GROUP = { top: 44, side: 16, icon: 24 } as const;

/** Box of a link label in px, and what it leaves around its text. */
const LINK_LABEL = { height: 18, padding: 12 } as const;

/**
 * Constant ADVANCE
 *
 * @description
 * Advance widths in px, measured on the site's fonts: Geist 500 at 14 px averages 0.59 em and reaches
 * 0.97 em on its widest letters; Geist Mono at 12 px is 0.6 em for every character. Approximate on
 * purpose: a longer name ends in an ellipsis on the page.
 */
const ADVANCE = { name: 14 * 0.59, wide: 14 * 0.97, mono: 12 * 0.6 } as const;

/**
 * Constant SPACING
 *
 * @description
 * Distances in px, given to the drawing and to each group, which inherits nothing. The engine's
 * `considerModelOrder` is left out: it fails on links that cross a group.
 */
const SPACING: Readonly<Record<string, string>> = {
  'elk.spacing.nodeNode': '20',
  'elk.spacing.edgeNode': '16',
  'elk.spacing.edgeLabel': '4',
  'elk.layered.spacing.nodeNodeBetweenLayers': '40',
  'elk.layered.spacing.edgeNodeBetweenLayers': '20',
};

/** Side shift in px below which a link is drawn straight: the engine leaves such steps at the labels. */
const STEP: number = 3;

/**
 * Constant CACHE_SIZE
 *
 * @description
 * Diagrams kept laid out: the snapshot is read at every page render, and a large diagram takes a
 * tenth of a second.
 */
const CACHE_SIZE: number = 100;

/** Layouts of the published diagrams by source, the least recently read first. */
const cache: Map<string, Promise<ArchitectureBlockDto | null>> = new Map<
  string,
  Promise<ArchitectureBlockDto | null>
>();

/** Placed group or node, as an end of a link. */
type PlacedElement = ArchitectureBlockDto['groups'][number];

/** Point of a link, as the contract writes it. */
type Point = ArchitectureBlockDto['links'][number]['points'][number];

/** Place and size of an element in the drawing. */
type Box = Pick<ArchitectureBlockDto['nodes'][number], 'x' | 'y' | 'width' | 'height'>;

/**
 * Function nameWidth
 *
 * @description
 * Approximate width of a node name.
 *
 * @param {string} name - Name.
 * @returns {number} Width in px.
 */
function nameWidth(name: string): number {
  const wide: number = name.match(/[MWmw@%&\u2014\u2026]/g)?.length ?? 0;
  return wide * ADVANCE.wide + (name.length - wide) * ADVANCE.name;
}

/**
 * Function nodeWidth
 *
 * @description
 * Width of a card holding its icon, name and note, in steps of 8 px so that similar cards align.
 *
 * @param {ArchitectureNode} node - Node.
 * @returns {number} Width in px.
 */
function nodeWidth(node: ArchitectureNode): number {
  const text: number = Math.max(nameWidth(node.label), (node.note ?? '').length * ADVANCE.mono);
  const width: number = 2 * NODE.padding + (node.icon === null ? 0 : NODE.icon) + text;
  return Math.max(NODE.minWidth, Math.ceil(width / 8) * 8);
}

/**
 * Function groupOptions
 *
 * @description
 * Leaves room for the title of a group. The engine reads the minimum size before it turns a downward
 * drawing, so the title width is given as the height there.
 *
 * @param {ArchitectureGroup} group - Group.
 * @param {ArchitectureDiagram['direction']} direction - Reading direction.
 * @returns {Record<string, string>} ELK options.
 */
function groupOptions(
  group: ArchitectureGroup,
  direction: ArchitectureDiagram['direction'],
): Record<string, string> {
  const title: number = Math.ceil(
    2 * GROUP.side + (group.icon === null ? 0 : GROUP.icon) + group.label.length * ADVANCE.mono,
  );
  return {
    ...SPACING,
    'elk.padding': `[top=${GROUP.top},left=${GROUP.side},bottom=${GROUP.side},right=${GROUP.side}]`,
    'elk.nodeSize.constraints': 'MINIMUM_SIZE',
    'elk.nodeSize.minimum': direction === 'down' ? `(0,${title})` : `(${title},0)`,
  };
}

/**
 * Function toGraph
 *
 * @description
 * Writes a diagram as an ELK graph whose identifiers are the element paths. Every coordinate comes
 * back relative to the drawing, and a fixed seed gives the same drawing for the same source.
 *
 * @param {ArchitectureDiagram} diagram - Diagram.
 * @returns {ElkNode} Graph to lay out.
 */
function toGraph(diagram: ArchitectureDiagram): ElkNode {
  const childrenOf = (parent: string | null): ElkNode[] => [
    ...diagram.nodes
      .filter((node: ArchitectureNode): boolean => node.parent === parent)
      .map((node: ArchitectureNode): ElkNode => ({
        id: node.path,
        width: nodeWidth(node),
        height: NODE.height,
      })),
    ...diagram.groups
      .filter((group: ArchitectureGroup): boolean => group.parent === parent)
      .map((group: ArchitectureGroup): ElkNode => ({
        id: group.path,
        layoutOptions: groupOptions(group, diagram.direction),
        children: childrenOf(group.path),
      })),
  ];
  return {
    // A name never starts with a slash: no element can take these identifiers.
    id: '/',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': diagram.direction === 'down' ? 'DOWN' : 'RIGHT',
      'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.randomSeed': '1',
      'elk.json.shapeCoords': 'ROOT',
      'elk.json.edgeCoords': 'ROOT',
      // The outline of an outer element is drawn whole.
      'elk.padding': '[top=2,left=2,bottom=2,right=2]',
      ...SPACING,
      'elk.edgeLabels.placement': 'CENTER',
    },
    children: childrenOf(null),
    edges: diagram.links.map((link: ArchitectureLink, index: number): ElkExtendedEdge => ({
      id: `/${index}`,
      sources: [link.first],
      targets: [link.second],
      labels:
        link.label === null
          ? []
          : [
              {
                text: link.label,
                width: 2 * Math.ceil((link.label.length * ADVANCE.mono + LINK_LABEL.padding) / 2),
                height: LINK_LABEL.height,
              },
            ],
    })),
  };
}

/**
 * Function straighten
 *
 * @description
 * Removes the side steps of at most `STEP` px from a route: the shorter of the two segments around the
 * step moves onto the line of the other.
 *
 * @param {readonly Point[]} route - Route of horizontal and vertical segments.
 * @returns {Point[]} Route without such steps.
 */
function straighten(route: readonly Point[]): Point[] {
  const points: Point[] = route.map(([x, y]: Point): Point => [x, y]);
  const length = (from: Point, to: Point): number =>
    Math.abs(from[0] - to[0]) + Math.abs(from[1] - to[1]);
  for (let index: number = 1; index + 2 < points.length; index++) {
    const [before, start, end, after] = points.slice(index - 1, index + 3) as [
      Point,
      Point,
      Point,
      Point,
    ];
    if (length(start, end) > STEP) continue;
    const axis: 0 | 1 = start[0] === end[0] ? 1 : 0;
    if (length(before, start) < length(end, after)) before[axis] = end[axis];
    else after[axis] = start[axis];
    points.splice(index, 2);
    index = Math.max(0, index - 2);
  }
  return points;
}

/**
 * Function toBox
 *
 * @description
 * Place and size of a laid out element or label in whole px.
 *
 * @param {ElkNode | ElkLabel | undefined} shape - Laid out shape.
 * @returns {Box} Box.
 */
function toBox(shape: ElkNode | ElkLabel | undefined): Box {
  return {
    x: Math.round(shape?.x ?? 0),
    y: Math.round(shape?.y ?? 0),
    width: Math.round(shape?.width ?? 0),
    height: Math.round(shape?.height ?? 0),
  };
}

/**
 * Function attach
 *
 * @description
 * Carries the end of a route to the outline of its element: on rare downward drawings the engine stops
 * it one spacing short of the card.
 *
 * @param {Point} end - First or last point, moved in place.
 * @param {Point} next - Neighbouring point of the route.
 * @param {Box} box - Element of this end.
 */
function attach(end: Point, next: Point, box: Box): void {
  const axis: 0 | 1 = end[0] === next[0] ? 1 : 0;
  const [near, far]: [number, number] =
    axis === 1 ? [box.y, box.y + box.height] : [box.x, box.x + box.width];
  if (next[axis] <= near) end[axis] = near;
  else if (next[axis] >= far) end[axis] = far;
}

/**
 * Function toPoints
 *
 * @description
 * Route of a laid out link in whole px, from the first to the second element.
 *
 * @param {ElkExtendedEdge} edge - Laid out edge.
 * @param {Box} first - First element.
 * @param {Box} second - Second element.
 * @returns {Point[]} Points of the route.
 */
function toPoints(edge: ElkExtendedEdge, first: Box, second: Box): Point[] {
  const points: Point[] = straighten(
    (edge.sections ?? [])
      .flatMap((section: ElkEdgeSection): ElkPoint[] => [
        section.startPoint,
        ...(section.bendPoints ?? []),
        section.endPoint,
      ])
      .map(({ x, y }: ElkPoint): Point => [Math.round(x), Math.round(y)]),
  );
  attach(points[0] as Point, points[1] as Point, first);
  attach(points.at(-1) as Point, points.at(-2) as Point, second);
  return points;
}

/**
 * Function toLink
 *
 * @description
 * Publishes a laid out link from its tail to its head: a link written `a <- b` keeps `a` first in the
 * drawing and reads from b to a.
 *
 * @param {ArchitectureLink} link - Link.
 * @param {ElkExtendedEdge} edge - Its laid out edge.
 * @param {ReadonlyMap<string, PlacedElement>} elements - Placed elements by path.
 * @returns {ArchitectureBlockDto['links'][number]} Public link.
 */
function toLink(
  link: ArchitectureLink,
  edge: ElkExtendedEdge,
  elements: ReadonlyMap<string, PlacedElement>,
): ArchitectureBlockDto['links'][number] {
  const first: PlacedElement = elements.get(link.first) as PlacedElement;
  const second: PlacedElement = elements.get(link.second) as PlacedElement;
  const points: Point[] = toPoints(edge, first, second);
  const backwards: boolean = link.ends === 'first';
  const { x, y, width }: Box = toBox(edge.labels?.[0]);
  return {
    points: backwards ? points.reverse() : points,
    label: link.label === null ? null : { text: link.label, x, y, width },
    style: link.style,
    ends: link.ends === 'both' || link.ends === 'none' ? link.ends : 'to',
    from: (backwards ? second : first).label,
    to: (backwards ? first : second).label,
  };
}

/**
 * Function layoutArchitecture
 *
 * @description
 * Places the elements of a diagram and routes its links with right angles, around every card.
 *
 * @param {string} source - Source of the diagram, published beside its drawing.
 * @param {ArchitectureDiagram} diagram - Parsed source.
 * @returns {Promise<ArchitectureBlockDto>} Drawing.
 */
async function layoutArchitecture(
  source: string,
  diagram: ArchitectureDiagram,
): Promise<ArchitectureBlockDto> {
  const graph: ElkNode = await elk.layout(toGraph(diagram));
  const shapes: Map<string, ElkNode> = new Map<string, ElkNode>();
  const collect = (node: ElkNode): void => {
    shapes.set(node.id, node);
    node.children?.forEach(collect);
  };
  collect(graph);
  const groups: ArchitectureBlockDto['groups'] = diagram.groups.map(
    ({ path, label, icon }: ArchitectureGroup): PlacedElement => ({
      label,
      icon,
      ...toBox(shapes.get(path)),
    }),
  );
  const nodes: ArchitectureBlockDto['nodes'] = diagram.nodes.map(
    ({
      path,
      label,
      note,
      icon,
      shape,
    }: ArchitectureNode): ArchitectureBlockDto['nodes'][number] => ({
      label,
      note,
      icon,
      shape,
      ...toBox(shapes.get(path)),
    }),
  );
  const elements: ReadonlyMap<string, PlacedElement> = new Map<string, PlacedElement>(
    [...diagram.groups, ...diagram.nodes].map(
      ({ path }: ArchitectureGroup, index: number): [string, PlacedElement] => [
        path,
        [...groups, ...nodes][index] as PlacedElement,
      ],
    ),
  );
  return {
    type: 'architecture',
    source,
    description: diagram.description,
    width: Math.ceil(graph.width ?? 0),
    height: Math.ceil(graph.height ?? 0),
    groups,
    nodes,
    links: diagram.links.map(
      (link: ArchitectureLink, index: number): ArchitectureBlockDto['links'][number] =>
        toLink(link, graph.edges?.[index] as ElkExtendedEdge, elements),
    ),
  };
}

/**
 * Function toArchitecturePreview
 *
 * @description
 * Draws the source being typed in the editor, or tells its errors. Nothing is cached: each keystroke
 * is another source.
 *
 * @param {string} source - Source of the diagram.
 * @returns {Promise<ArchitecturePreviewDto>} Drawing or errors.
 */
export async function toArchitecturePreview(source: string): Promise<ArchitecturePreviewDto> {
  const parsed: ArchitectureParse = parseArchitecture(source);
  return parsed.ok
    ? { ok: true, diagram: await layoutArchitecture(source, parsed.diagram) }
    : { ok: false, errors: parsed.errors.map((error: ArchitectureError) => ({ ...error })) };
}

/**
 * Function toArchitectureBlock
 *
 * @description
 * Draws a published diagram, once per source while it stays among the `CACHE_SIZE` last read.
 *
 * @param {string} source - Source of the diagram.
 * @returns {Promise<ArchitectureBlockDto | null>} Drawing, or `null` when the source cannot be drawn:
 * the caller then publishes it as code, a page never fails for a diagram.
 */
export function toArchitectureBlock(source: string): Promise<ArchitectureBlockDto | null> {
  const drawing: Promise<ArchitectureBlockDto | null> =
    cache.get(source) ??
    toArchitecturePreview(source).then(
      (preview: ArchitecturePreviewDto): ArchitectureBlockDto | null =>
        preview.ok ? preview.diagram : null,
      (): null => null,
    );
  // Written again at each read, so that the first key is the least recently read one.
  cache.delete(source);
  cache.set(source, drawing);
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value as string);
  return drawing;
}

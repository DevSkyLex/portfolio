import {
  ARCHITECTURE_ERROR_CODES as CONTRACT_ERROR_CODES,
  ARCHITECTURE_LIMITS as CONTRACT_LIMITS,
  type ArchitectureBlockDto,
  ArchitectureBlockSchema,
  type ArchitecturePreviewDto,
} from '@vfortin/content-contracts';
import { ARCHITECTURE_ERROR_CODES, ARCHITECTURE_LIMITS } from '@vfortin/content-domain';
import {
  toArchitectureBlock,
  toArchitecturePreview,
} from '@internal/content-adapters-in/lib/http/presenters/architecture-layout/architecture-layout.presenter';

/** Fictional infrastructure using every construct of the language. */
const SOURCE: string = `description: Le navigateur passe par Nginx.
visitor: Navigateur {icon: browser; note: visiteur; shape: person}
vps: VPS {
  icon: server
  nginx: Nginx {icon: nginx; note: CSP, cache}
  services: Services {
    web: Site {icon: angular}
    identity: Identity {note: NestJS}
    content: Content {note: NestJS}
  }
  db: PostgreSQL {icon: postgresql; note: 3 schemas; shape: store}
}
visitor -> vps.nginx: HTTPS
vps.nginx -> vps.services.web
vps.services.identity <- vps.nginx: /api/auth
vps.nginx -- vps.services.content
vps.services <-> vps.db: SQL {style: dashed}`;

/** Place and size of a drawn thing. */
type Box = Pick<ArchitectureBlockDto['nodes'][number], 'x' | 'y' | 'width' | 'height'>;

/**
 * Function draw
 *
 * @description
 * Lays out a source that must parse.
 */
async function draw(source: string): Promise<ArchitectureBlockDto> {
  const preview: ArchitecturePreviewDto = await toArchitecturePreview(source);
  if (!preview.ok) throw new Error(JSON.stringify(preview.errors));
  return preview.diagram;
}

/**
 * Function overlaps
 *
 * @description
 * Tells whether two boxes share an area, touching borders excluded.
 */
function overlaps(a: Box, b: Box): boolean {
  return a.x + a.width > b.x && b.x + b.width > a.x && a.y + a.height > b.y && b.y + b.height > a.y;
}

/**
 * Function segments
 *
 * @description
 * Segments of a route as flat boxes.
 */
function segments(points: readonly (readonly [number, number])[]): Box[] {
  return points.slice(1).map(([x, y]: readonly [number, number], index: number): Box => {
    const [fromX, fromY]: readonly [number, number] = points[index] ?? [x, y];
    return {
      x: Math.min(x, fromX),
      y: Math.min(y, fromY),
      width: Math.abs(x - fromX),
      height: Math.abs(y - fromY),
    };
  });
}

/**
 * Function onOutline
 *
 * @description
 * Tells whether a point lies on the border of a box.
 */
function onOutline([x, y]: readonly [number, number], box: Box): boolean {
  const right: number = box.x + box.width;
  const bottom: number = box.y + box.height;
  const inside: boolean = x >= box.x && x <= right && y >= box.y && y <= bottom;
  return inside && (x === box.x || x === right || y === box.y || y === bottom);
}

describe('toArchitecturePreview', (): void => {
  it('mirrors the limits and the error codes of the domain', (): void => {
    expect(CONTRACT_LIMITS).toEqual(ARCHITECTURE_LIMITS);
    expect(CONTRACT_ERROR_CODES).toEqual(ARCHITECTURE_ERROR_CODES);
  });

  it.each(['right', 'down'])(
    'draws %s without a crossed card, label or border',
    async (direction: string): Promise<void> => {
      const diagram: ArchitectureBlockDto = await draw(`direction: ${direction}\n${SOURCE}`);
      expect(ArchitectureBlockSchema.parse(diagram)).toEqual(diagram);
      const labels: Box[] = diagram.links.flatMap(({ label }): Box[] =>
        label === null ? [] : [{ ...label, height: 18 }],
      );
      const routes: Box[] = diagram.links.flatMap(({ points }): Box[] => segments(points));
      const solid: Box[] = [...diagram.nodes, ...labels];
      for (const [index, box] of solid.entries()) {
        expect(solid.slice(index + 1).some((other: Box): boolean => overlaps(box, other))).toBe(
          false,
        );
        expect(routes.some((route: Box): boolean => overlaps(route, box))).toBe(false);
      }
      for (const { width, height } of routes) expect(Math.min(width, height)).toBe(0);
      for (const box of [...solid, ...diagram.groups, ...routes]) {
        expect(box.x + box.width).toBeLessThanOrEqual(diagram.width);
        expect(box.y + box.height).toBeLessThanOrEqual(diagram.height);
      }
    },
  );

  it('reads in the asked direction', async (): Promise<void> => {
    const source: string = 'a: A\nb: B\na -> b';
    const [first, second] = (await draw(source)).nodes;
    expect(second?.x).toBeGreaterThan((first?.x ?? 0) + (first?.width ?? 0));
    expect(second?.y).toBe(first?.y);
    const [top, bottom] = (await draw(`direction: down\n${source}`)).nodes;
    expect(bottom?.y).toBeGreaterThan((top?.y ?? 0) + (top?.height ?? 0));
    expect(bottom?.x).toBe(top?.x);
  });

  it('keeps the texts, icons, shapes and styles of the source', async (): Promise<void> => {
    const diagram: ArchitectureBlockDto = await draw(SOURCE);
    expect(diagram).toMatchObject({
      type: 'architecture',
      source: SOURCE,
      description: 'Le navigateur passe par Nginx.',
      groups: [
        { label: 'VPS', icon: 'server' },
        { label: 'Services', icon: null },
      ],
    });
    expect(diagram.nodes[0]).toMatchObject({
      label: 'Navigateur',
      note: 'visiteur',
      icon: 'browser',
      shape: 'person',
    });
    expect(
      diagram.links.map(({ from, to, ends, style, label }): unknown[] => [
        from,
        to,
        ends,
        style,
        label?.text ?? null,
      ]),
    ).toEqual([
      ['Navigateur', 'Nginx', 'to', 'solid', 'HTTPS'],
      ['Nginx', 'Site', 'to', 'solid', null],
      ['Nginx', 'Identity', 'to', 'solid', '/api/auth'],
      ['Nginx', 'Content', 'none', 'solid', null],
      ['Services', 'PostgreSQL', 'both', 'dashed', 'SQL'],
    ]);
  });

  it('routes each link from the outline of its first element to that of the last', async (): Promise<void> => {
    const diagram: ArchitectureBlockDto = await draw(SOURCE);
    const boxOf = (label: string): Box =>
      [...diagram.groups, ...diagram.nodes].find(
        (element): boolean => element.label === label,
      ) as Box;
    for (const { points, from, to } of diagram.links) {
      expect(onOutline(points[0] ?? [-1, -1], boxOf(from))).toBe(true);
      expect(onOutline(points.at(-1) ?? [-1, -1], boxOf(to))).toBe(true);
    }
  });

  it('widens a card and a group to their texts', async (): Promise<void> => {
    const long: string = 'Un nom bien plus long que les autres';
    const diagram: ArchitectureBlockDto = await draw(
      `a: A\nb: ${long}\ng: ${long} {\n  c: C\n}\nh: ${long} {\n  icon: server\n  d: D\n}`,
    );
    const [short, wide] = diagram.nodes;
    expect(short?.width).toBe(144);
    expect(wide?.width).toBeGreaterThan(250);
    expect(diagram.groups[0]?.width).toBeGreaterThan(250);
    expect(diagram.groups[1]?.width).toBeGreaterThan(diagram.groups[0]?.width ?? 0);
  });

  it('gives the same drawing for the same source', async (): Promise<void> => {
    expect(await draw(SOURCE)).toEqual(await draw(SOURCE));
  });

  it('draws a source without description, and lists the errors of a broken one', async (): Promise<void> => {
    expect((await draw('a: A')).description).toBe('');
    expect(await toArchitecturePreview('a: A\na -> b')).toEqual({
      ok: false,
      errors: [{ line: 2, code: 'unknown-name', name: 'b' }],
    });
  });
});

describe('toArchitectureBlock', (): void => {
  it('draws a source once while it is among the last read', async (): Promise<void> => {
    const drawing: Promise<ArchitectureBlockDto | null> = toArchitectureBlock(SOURCE);
    expect((await drawing)?.source).toBe(SOURCE);
    // Refused sources take a place too, without the time of a layout.
    const others = async (from: number): Promise<void> => {
      for (let index: number = from; index < from + 99; index++) {
        await toArchitectureBlock(`a${index} ->`);
      }
    };
    await others(0);
    expect(toArchitectureBlock(SOURCE)).toBe(drawing);
    await others(100);
    expect(toArchitectureBlock(SOURCE)).toBe(drawing);
    await others(200);
    await toArchitectureBlock('one more ->');
    expect(toArchitectureBlock(SOURCE)).not.toBe(drawing);
  });

  it('answers null for a source it cannot draw', async (): Promise<void> => {
    expect(await toArchitectureBlock('a ->')).toBeNull();
  });
});

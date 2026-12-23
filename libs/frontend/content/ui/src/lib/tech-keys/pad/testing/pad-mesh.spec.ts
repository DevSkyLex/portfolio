import {
  caseMesh,
  floorMesh,
  keyMesh,
  MESH_STRIDE,
  type PadMesh,
} from '@internal/content-web-ui/lib/tech-keys/pad/pad-mesh';
import {
  CASE,
  CASE_EDGE,
  KEY,
  padGrid,
  type PadGrid,
} from '@internal/content-web-ui/lib/tech-keys/pad/pad-shape';
import { padRows } from '@internal/content-web-ui/lib/tech-keys/pad/testing/pad-rows';

/** Least and most of a number of the vertices. */
function range({ vertices }: PadMesh, place: number): [number, number] {
  const values: number[] = [...vertices].filter(
    (_: number, index: number): boolean => index % MESH_STRIDE === place,
  );
  return [Math.min(...values), Math.max(...values)];
}

function grid(columns: number, rows: number): PadGrid {
  return padGrid(
    padRows(
      Array.from({ length: rows }, (): null[] => Array.from({ length: columns }, () => null)),
    ),
  );
}

/** Volume under the triangles, seen from above: negative when they face down. */
function facing({ vertices, indices }: PadMesh): number {
  const at = (index: number, axis: number): number =>
    vertices[(indices[index] ?? 0) * MESH_STRIDE + axis] ?? 0;
  let area: number = 0;
  for (let index: number = 0; index < indices.length; index += 3)
    area +=
      (at(index + 1, 0) - at(index, 0)) * (at(index + 2, 1) - at(index, 1)) -
      (at(index + 2, 0) - at(index, 0)) * (at(index + 1, 1) - at(index, 1));
  return area / 2;
}

describe('padGrid', (): void => {
  it('takes the extent of the keys, in any order', (): void => {
    const keys: ReturnType<typeof padRows> = padRows([
      ['a', 'b', 'c'],
      ['d', null, 'e'],
    ]);
    expect(padGrid(keys)).toEqual({ columns: 3, rows: 2, dark: 2.5 });
    expect(padGrid([...keys].reverse())).toEqual({ columns: 3, rows: 2, dark: 2.5 });
  });

  it('loses the last row of a deep pad in the dark', (): void => {
    expect(grid(4, 5).dark).toBe(4);
    expect(grid(4, 8).dark).toBe(7);
  });

  it('stands without a key', (): void => {
    expect(padGrid([])).toEqual({ columns: 1, rows: 1, dark: 2.5 });
  });
});

describe.each([
  ['keyMesh', keyMesh()],
  ['caseMesh', caseMesh(grid(4, 5))],
  ['floorMesh', floorMesh(grid(4, 5))],
])('%s', (_: string, mesh: PadMesh): void => {
  it('has whole triangles between vertices that exist', (): void => {
    expect(mesh.vertices.length % MESH_STRIDE).toBe(0);
    expect(mesh.indices.length % 3).toBe(0);
    expect(mesh.indices.length).toBeGreaterThan(0);
    expect(Math.max(...mesh.indices)).toBeLessThan(mesh.vertices.length / MESH_STRIDE);
    expect([...mesh.vertices].every(Number.isFinite)).toBe(true);
  });

  it('shows its faces to the camera', (): void => {
    expect(facing(mesh)).toBeGreaterThan(0);
  });
});

describe('keyMesh', (): void => {
  it('stands on the pad and stays in its place', (): void => {
    const mesh: PadMesh = keyMesh();
    const [bottom, top]: [number, number] = range(mesh, 2);
    expect(bottom).toBe(0);
    // The steps of the bevel pass beside its highest point.
    expect(top).toBeCloseTo(KEY.top, 3);
    for (const axis of [0, 1]) {
      const [from, to]: [number, number] = range(mesh, axis);
      expect(from).toBeCloseTo(-KEY.foot, 5);
      expect(to).toBeCloseTo(KEY.foot, 5);
    }
  });
});

describe('caseMesh', (): void => {
  it.each([
    [1, 1],
    [2, 7],
    [6, 3],
  ])('goes around %i columns and %i rows', (columns: number, rows: number): void => {
    const mesh: PadMesh = caseMesh(grid(columns, rows));
    const [left, right]: [number, number] = range(mesh, 0);
    const [front, back]: [number, number] = range(mesh, 1);
    expect(left).toBeCloseTo(CASE_EDGE, 5);
    expect(right).toBeCloseTo(columns - 1 - CASE_EDGE, 5);
    expect(front).toBeCloseTo(CASE_EDGE, 5);
    expect(back).toBeCloseTo(rows - 1 - CASE_EDGE, 5);
    expect(range(mesh, 2)[1]).toBeCloseTo(CASE.top, 5);
  });
});

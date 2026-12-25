import {
  bendStrength,
  bendTile,
  type TileBox,
  type WindowSize,
} from '@internal/ui/lib/tile/utils/tile-bend/tile-bend.utils';

const view: WindowSize = { width: 1440, height: 900 };
const box: TileBox = { left: 72, top: 0, width: 634, height: 412 };

/** Where a point of the tile, from its top left corner, stands in the window once the tile is bent. */
function place(tile: TileBox, strength: number, x: number, y: number): [number, number] {
  const matrix: number[] = bendTile(tile, view, strength)
    .transform.replace(/^matrix3d\(|\)$/g, '')
    .split(',')
    .map(Number);
  const at = (column: number, row: number): number => matrix[column * 4 + row] ?? 0;
  const [u, v]: [number, number] = [x - tile.width / 2, y - tile.height / 2];
  const project = (row: number): number => at(0, row) * u + at(1, row) * v + at(3, row);
  return [
    project(0) / project(3) + tile.left + tile.width / 2,
    project(1) / project(3) + tile.top + tile.height / 2,
  ];
}

/** Where the bend of the site puts a corner: away from the axis of the window, and from the middle of its height. */
const wanted = (tile: TileBox, strength: number, x: number, y: number): number => {
  const push: number = 1 - Math.sin((Math.PI * (tile.top + y)) / view.height);
  return tile.left + x + tile.width * strength * ((tile.left + x) / view.width - 0.5) * push;
};

describe('bendStrength', (): void => {
  it('follows the speed of the page with a delay, up to a limit, and dies once the page stops', (): void => {
    const run = (from: number, speed: number, frames: number): number =>
      Array.from({ length: frames }).reduce<number>(
        (strength: number): number => bendStrength(strength, speed, 1000 / 60),
        from,
      );
    const [first, second]: [number, number] = [run(0, 1, 1), run(0, 1, 2)];
    expect(first).toBeGreaterThan(0);
    expect(second).toBeGreaterThan(first);
    expect(run(0, 1, 60)).toBeCloseTo(0.058, 3);
    expect(run(0, 2.5, 60)).toBeCloseTo(0.125, 2);
    expect(run(0, 200, 600)).toBeLessThanOrEqual(0.3);
    expect(run(0.12, 0, 36)).toBeLessThan(0.0005);
  });
});

describe('bendTile', (): void => {
  it('leaves a tile flat while the page is still', (): void => {
    const { transform, clip } = bendTile(box, view, 0);
    expect(
      transform
        .replace(/^matrix3d\(|\)$/g, '')
        .split(',')
        .map(Number),
    ).toEqual([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    expect(clip).toBe('');
  });

  it('puts the corners away from the axis of the window, and leaves their height', (): void => {
    for (const tile of [box, { ...box, left: 734 }, { ...box, left: 403, top: 600 }]) {
      for (const [x, y] of [
        [0, 0],
        [tile.width, 0],
        [0, tile.height],
        [tile.width, tile.height],
      ] as const) {
        const [left, top] = place(tile, 0.12, x, y);
        expect(left).toBeCloseTo(wanted(tile, 0.12, x, y), 1);
        expect(top).toBeCloseTo(tile.top + y, 1);
      }
    }
    // The outer corner at the top of the window goes 34 px out.
    expect(72 - place(box, 0.12, 0, 0)[0]).toBeCloseTo(34, 0);
  });

  it('hollows the outer side between its corners, twice as far for the control point', (): void => {
    const controls = (tile: TileBox): number[] =>
      [...bendTile(tile, view, 0.12).clip.matchAll(/Q([\d.]+) /g)].map(([, x]): number =>
        Number(x),
      );
    const middle: TileBox = { ...box, top: 244 };
    const [right, left] = controls(middle);
    const chord: number = (wanted(middle, 0.12, 0, 0) + wanted(middle, 0.12, 0, 412)) / 2;
    expect(left).toBeCloseTo(2 * (wanted(middle, 0.12, 0, 206) - chord), 1);
    // The inner side is next to the axis.
    expect(right).toBeCloseTo(634, 0);
    const [mirrored] = controls({ ...middle, left: 734 });
    expect(634 - (mirrored ?? 0)).toBeCloseTo(left ?? 0, 1);
  });
});

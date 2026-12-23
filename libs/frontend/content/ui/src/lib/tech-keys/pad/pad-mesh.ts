import { CASE, KEY, type PadGrid } from '@internal/content-web-ui/lib/tech-keys/pad/pad-shape';

/**
 * Constant MESH_STRIDE
 *
 * @description
 * Numbers of a vertex: its place, then its normal, that the shader brings back to one.
 */
export const MESH_STRIDE: number = 6;

/**
 * Interface PadMesh
 * @interface PadMesh
 *
 * @description
 * Triangles of a part of the pad.
 */
export interface PadMesh {
  // #region Properties
  readonly vertices: Float32Array;

  readonly indices: Uint16Array;
  // #endregion
}

/** A rounded rectangle of a shape, and the slope of the surface there: out from the middle, and up. */
interface Ring {
  readonly halfWidth: number;
  readonly halfDepth: number;
  readonly radius: number;
  readonly height: number;
  readonly out: number;
  readonly up: number;
}

/** Quarter turns of a ring: direction of each corner from the middle. */
const CORNERS: readonly (readonly [number, number])[] = [
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
];

/** Skins the rings, from the first to the last. */
function skin(rings: readonly Ring[], steps: number, middle: readonly [number, number]): PadMesh {
  const vertices: number[] = [];
  const indices: number[] = [];
  const around: number = CORNERS.length * steps;
  for (const ring of rings)
    CORNERS.forEach(([sideX, sideY]: readonly [number, number], quarter: number): void => {
      for (let step: number = 0; step < steps; step++) {
        const angle: number = ((quarter + step / (steps - 1)) * Math.PI) / 2;
        const x: number = Math.cos(angle);
        const y: number = Math.sin(angle);
        vertices.push(
          middle[0] + sideX * (ring.halfWidth - ring.radius) + ring.radius * x,
          middle[1] + sideY * (ring.halfDepth - ring.radius) + ring.radius * y,
          ring.height,
          x * ring.out,
          y * ring.out,
          ring.up,
        );
      }
    });
  for (let ring: number = 0; ring < rings.length - 1; ring++)
    for (let step: number = 0; step < around; step++) {
      const here: number = ring * around + step;
      const next: number = ring * around + ((step + 1) % around);
      indices.push(here, next, here + around, next, next + around, here + around);
    }
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}

/**
 * Function keyMesh
 *
 * @description
 * A key at the origin: slanted sides, a round bevel, and a top slightly hollowed for the finger.
 *
 * @returns {PadMesh} Triangles of the key.
 */
export function keyMesh(): PadMesh {
  const { top, foot, shoulder, bevel, hollow }: typeof KEY = KEY;
  const corner: number = 0.075;
  const bevelSteps: number = 10;
  const flat: number = shoulder - bevel;
  const slope: number = Math.atan2(foot - shoulder, top - bevel);
  const square = (half: number, rest: Omit<Ring, 'halfWidth' | 'halfDepth'>): Ring => ({
    halfWidth: half,
    halfDepth: half,
    ...rest,
  });
  const rings: Ring[] = [
    square(foot, { radius: 0.13, height: 0, out: Math.cos(slope), up: Math.sin(slope) }),
  ];
  // Slightly past the vertical, so that the bevel meets the hollow without a crease.
  const end: number = Math.PI / 2 + 0.07;
  for (let step: number = 0; step < bevelSteps; step++) {
    const angle: number = slope + ((end - slope) * step) / (bevelSteps - 1);
    const out: number = Math.cos(angle);
    const up: number = Math.sin(angle);
    rings.push(
      square(flat + bevel * out, {
        radius: corner + bevel * out,
        height: top - bevel + bevel * up,
        out,
        up,
      }),
    );
  }
  for (const part of [0.94, 0.5, 0]) {
    const half: number = flat * part;
    rings.push(
      square(half, {
        radius: corner * part,
        height: top - hollow * (flat * flat - half * half),
        out: -2 * hollow * half,
        up: 1,
      }),
    );
  }
  return skin(rings, 9, [0, 0]);
}

/** Half sides of the grid, with a border of a given width. */
function around(grid: PadGrid, border: number): Pick<Ring, 'halfWidth' | 'halfDepth'> {
  return { halfWidth: grid.columns / 2 + border, halfDepth: grid.rows / 2 + border };
}

/** Middle of the pad: the first key stands at the origin. */
function middleOf(grid: PadGrid): readonly [number, number] {
  return [(grid.columns - 1) / 2, (grid.rows - 1) / 2];
}

/**
 * Function caseMesh
 *
 * @description
 * The frame around the keys: the skirt, a round edge, a thin lip, and the wall that faces the keys.
 *
 * @param {PadGrid} grid - Extent of the pad.
 *
 * @returns {PadMesh} Triangles of the frame, in the place of the pad.
 */
export function caseMesh(grid: PadGrid): PadMesh {
  const { gap, wall, top, skirt, bevel, lip }: typeof CASE = CASE;
  const edgeSteps: number = 7;
  const lipSteps: number = 5;
  const rings: Ring[] = [
    { ...around(grid, gap + wall), radius: 0.3, height: -skirt, out: 1, up: 0 },
  ];
  for (let step: number = 0; step < edgeSteps; step++) {
    const angle: number = ((step / (edgeSteps - 1)) * Math.PI) / 2;
    const out: number = Math.cos(angle);
    const up: number = Math.sin(angle);
    rings.push({
      ...around(grid, gap + wall - bevel + bevel * out),
      radius: 0.25 + bevel * out,
      height: top - bevel + bevel * up,
      out,
      up,
    });
  }
  for (let step: number = 0; step < lipSteps; step++) {
    const angle: number = ((1 - step / (lipSteps - 1)) * Math.PI) / 2;
    const out: number = -Math.cos(angle);
    const up: number = Math.sin(angle);
    rings.push({
      ...around(grid, gap + lip + lip * out),
      radius: 0.15 + lip * out,
      height: top - lip + lip * up,
      out,
      up,
    });
  }
  rings.push({ ...around(grid, gap), radius: 0.12, height: 0, out: -1, up: 0 });
  return skin(rings, 14, middleOf(grid));
}

/**
 * Function floorMesh
 *
 * @description
 * The bottom of the pad, where the light lies.
 *
 * @param {PadGrid} grid - Extent of the pad.
 *
 * @returns {PadMesh} Triangles of the bottom, in the place of the pad.
 */
export function floorMesh(grid: PadGrid): PadMesh {
  const flat: Pick<Ring, 'height' | 'out' | 'up'> = { height: 0, out: 0, up: 1 };
  return skin(
    [
      { ...around(grid, CASE.gap), radius: 0.12, ...flat },
      { halfWidth: 0, halfDepth: 0, radius: 0, ...flat },
    ],
    9,
    middleOf(grid),
  );
}

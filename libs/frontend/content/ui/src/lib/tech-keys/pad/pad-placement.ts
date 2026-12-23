import type { PadView } from '@internal/content-web-ui/lib/tech-keys/models/pad-view/pad-view.interface';
import {
  CAMERA,
  PadCamera,
  type PadFraming,
} from '@internal/content-web-ui/lib/tech-keys/pad/pad-camera';
import {
  CASE,
  CASE_EDGE,
  KEY,
  type PadGrid,
} from '@internal/content-web-ui/lib/tech-keys/pad/pad-shape';

/**
 * Constant SWAY
 *
 * @description
 * How far the camera turns and tilts by itself, and towards the pointer, on each side, in radians.
 */
export const SWAY: {
  readonly yaw: { readonly drift: number; readonly lean: number };
  readonly tilt: { readonly drift: number; readonly lean: number };
} = { yaw: { drift: 0.035, lean: 0.02 }, tilt: { drift: 0.018, lean: 0.0125 } };

/**
 * Place of the target of the camera from the right and from the bottom of the room, in sides of a key. Under
 * the words the pad has the whole width for its front corner and its first three columns.
 */
const FROM_RIGHT: { readonly beside: number; readonly under: number } = {
  beside: 1.42,
  under: 1.2,
};
const FROM_BOTTOM: number = 1.24;

/** Side of a key for a room of one pixel of height: three rows and the dark above them. */
const HEIGHT_SHARE: number = 0.295;

/** Under this side a key says nothing: the pad then slides out of the room instead of shrinking. */
const SMALLEST: number = 84;

/** Room kept between the pad and the words. */
const CLEARANCE: number = 12;

/** Border of the picture around the pad, in sides of a key: the glow dies there. */
const BORDER: number = 0.5;

/**
 * Interface PadPlacement
 * @interface PadPlacement
 *
 * @description
 * Place of the picture in its room, and of the pad in the picture, in CSS pixels.
 */
export interface PadPlacement extends PadFraming {
  // #region Properties
  readonly left: number;

  readonly top: number;

  /** Width of the left border where the picture fades, 0 when it starts at the edge of the room. */
  readonly fade: number;
  // #endregion
}

/** Points of the pad that decide its place, for a side of one, from the target of the camera. */
interface Silhouette {
  /** Farthest point on the left: the front corner. */
  readonly left: number;
  /** Highest point. */
  readonly top: number;
  /** Left edge of the pad for each way the camera sways: a point of the line, and its slope. */
  readonly edges: readonly {
    readonly x: number;
    readonly y: number;
    readonly slope: number;
  }[];
}

/** Outline of the pad over the whole sway of the camera. */
function silhouette(grid: PadGrid): Silhouette {
  const camera: PadCamera = new PadCamera();
  const one: PadFraming = { width: 1, height: 1, unit: 1, x: 0, y: 0 };
  const yaw: number = SWAY.yaw.drift + SWAY.yaw.lean;
  const tilt: number = SWAY.tilt.drift + SWAY.tilt.lean;
  const look = (x: number, y: number, z: number): { readonly x: number; readonly y: number } => {
    camera.project(x, y, z);
    return { x: camera.point[0] ?? 0, y: camera.point[1] ?? 0 };
  };
  const edges: { x: number; y: number; slope: number }[] = [];
  let left: number = 0;
  let top: number = 0;
  for (const side of [-1, 1])
    for (const fall of [-1, 1]) {
      camera.aim(one, CAMERA.yaw + side * yaw, CAMERA.tilt + fall * tilt);
      const near: { readonly x: number; readonly y: number } = look(CASE_EDGE, 0, CASE.top);
      const far: { readonly x: number; readonly y: number } = look(CASE_EDGE, 3, CASE.top);
      edges.push({ ...near, slope: (far.x - near.x) / (far.y - near.y) });
      left = Math.min(left, look(CASE_EDGE, CASE_EDGE, CASE.top).x);
      top = Math.min(
        top,
        look(CASE_EDGE, grid.rows - 0.5, KEY.top).y,
        look(grid.columns - 0.5, grid.rows - 0.5, KEY.top).y,
      );
    }
  return { left, top, edges };
}

/**
 * Function padPlacement
 *
 * @description
 * Lays the pad out in its room. It rises from the bottom right corner, as large as the room allows, its
 * front corner inside. Beside the words, it is made smaller until its left edge clears every one of them,
 * wherever the camera sways; where that would make it too small, it slides to the right instead.
 *
 * @param {PadView} view - The room and its words.
 * @param {PadGrid} grid - Extent of the pad.
 *
 * @returns {PadPlacement} Whole CSS pixels for the picture.
 */
export function padPlacement(view: PadView, grid: PadGrid): PadPlacement {
  const { left, top, edges }: Silhouette = silhouette(grid);
  const fromRight: number = view.narrow ? FROM_RIGHT.under : FROM_RIGHT.beside;
  let unit: number = Math.min(view.height * HEIGHT_SHARE, view.width / (fromRight - left));
  // Where an edge passes at the foot of a word is a straight line of the side: `start - unit * pull`.
  const limits: { start: number; pull: number }[] = view.narrow
    ? []
    : view.words.flatMap(({ right, bottom }: PadView['words'][number]) =>
        edges.map(({ x, y, slope }: Silhouette['edges'][number]) => ({
          start: view.width + (bottom - view.height) * slope - right - CLEARANCE,
          pull: fromRight - x + (y - FROM_BOTTOM) * slope,
        })),
      );
  for (const { start, pull } of limits)
    unit = Math.min(unit, Math.max(start / pull, Math.min(unit, SMALLEST)));
  let slide: number = 0;
  for (const { start, pull } of limits) slide = Math.max(slide, unit * pull - start);

  const x: number = view.width - unit * fromRight + slide;
  const y: number = view.height - unit * FROM_BOTTOM;
  const start: number = Math.max(0, Math.floor(x + unit * (left - BORDER)));
  const ceiling: number = Math.max(0, Math.floor(y + unit * (top - BORDER)));
  return {
    left: start,
    top: ceiling,
    width: Math.max(1, Math.round(view.width - start)),
    height: Math.max(1, Math.round(view.height - ceiling)),
    unit,
    x: x - start,
    y: y - ceiling,
    fade: start > 0 ? unit * BORDER * 0.9 : 0,
  };
}

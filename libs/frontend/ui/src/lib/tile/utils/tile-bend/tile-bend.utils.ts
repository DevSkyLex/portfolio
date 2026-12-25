/** Place and size of a tile in the window, before it bends (px). */
export type TileBox = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

/** Size of the window (px). */
export interface WindowSize {
  readonly width: number;
  readonly height: number;
}

/** Shape of a tile that bends: the `transform` of its frame and the `clip-path` of its ground. */
export interface TileBend {
  readonly transform: string;
  /** Empty when the sides stay as good as straight. */
  readonly clip: string;
}

/** Most that a tile bends, however fast the page scrolls. */
const MOST: number = 0.3;

/** How much it bends for one pixel per millisecond, as long as the page is slow. */
const GAIN: number = 0.065;

/** Time (ms) in which it makes up for two thirds of a change of speed. */
const DELAY: number = 90;

/** Bow of a side (px) under which it counts as straight. */
const STRAIGHT: number = 0.25;

/** How far the height `y` of the window is pushed away from its axis: 0 in the middle, 1 at the top and at the foot. */
const push = (y: number): number => 1 - Math.sin(Math.PI * y);

/**
 * Function bendStrength
 *
 * @description
 * Strength of the bend of the tiles after a frame (D59): it follows the speed of the page, with a delay, and dies once the
 * page stops.
 *
 * @param {number} strength - Strength before the frame.
 * @param {number} speed - Speed of the page during the frame (px/ms), whatever its direction.
 * @param {number} elapsed - Length of the frame (ms).
 *
 * @returns {number} Strength after the frame, from 0 to 0.3.
 */
export function bendStrength(strength: number, speed: number, elapsed: number): number {
  const aim: number = MOST * (1 - Math.exp((-GAIN * speed) / MOST));
  return strength + (aim - strength) * (1 - Math.exp(-elapsed / DELAY));
}

/**
 * Function bendTile
 *
 * @description
 * Bends a tile as the page scrolls (D59): each of its points goes away from the vertical axis of the window, the more so as
 * it is far from this axis and from the middle of the height. The transform puts the four corners in place, and the clip
 * hollows the sides between them.
 *
 * @param {TileBox} box - Tile at rest.
 * @param {WindowSize} view - Window.
 * @param {number} strength - Strength of the bend.
 *
 * @returns {TileBend} Shape of the tile, for an origin at its centre.
 */
export function bendTile(box: TileBox, view: WindowSize, strength: number): TileBend {
  const { left, top, width, height }: TileBox = box;
  const amount: number = (strength * width) / view.width;
  const [head, middle, foot]: number[] = [0, 0.5, 1].map(
    (at: number): number => amount * push((top + at * height) / view.height),
  ) as [number, number, number];
  // Homography that widens the head by `1 + head` and the foot by `1 + foot`, away from the axis of the window.
  const half: number = height / 2;
  const [up, down]: readonly [number, number] = [1 / (1 + head), 1 / (1 + foot)];
  const depth: number = (up + down) / 2;
  const slope: number = (down - up) / height;
  const away: number = left + width / 2 - view.width / 2;
  const matrix: readonly number[] = [
    ...[1, 0, 0, 0],
    ...[-away * slope, depth, 0, slope],
    ...[0, 0, 1, 0],
    ...[away * (1 - depth), slope * half * half, 0, depth],
  ];
  /** Between the corners, a side stands this much nearer to the axis than a straight line, for a pixel of distance. */
  const hollow: number = (head + foot) / 2 - middle;
  const [start, end]: readonly [number, number] = [
    Math.max(0, -(away - width / 2) * hollow),
    Math.max(0, (away + width / 2) * hollow),
  ];
  return {
    transform: `matrix3d(${matrix.map((value: number): string => value.toFixed(8)).join(',')})`,
    clip:
      Math.max(start, end) < STRAIGHT
        ? ''
        : // The control point of a curve stands twice as far as its middle.
          `path("M0 0H${width}Q${(width - 2 * end).toFixed(2)} ${half} ${width} ${height}H0Q${(2 * start).toFixed(2)} ${half} 0 0Z")`,
  };
}

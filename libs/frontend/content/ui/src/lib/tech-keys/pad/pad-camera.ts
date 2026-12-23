/** Turn and tilt of the camera at rest, in radians, and its distance to what it looks at. */
export const CAMERA: { readonly yaw: number; readonly tilt: number; readonly distance: number } = {
  yaw: -0.3,
  tilt: 0.88,
  distance: 7.2,
};

/** Point of the pad the camera looks at and turns around: near the front corner, for any size of pad. */
const TARGET: readonly [number, number, number] = [1.35, 1.35, 0.4];

/** Depths that the picture covers. */
const NEAR: number = 1;
const FAR: number = 30;

/**
 * Interface PadFraming
 * @interface PadFraming
 *
 * @description
 * How the camera frames the pad: size of the picture and place of its target in it, in CSS pixels.
 */
export interface PadFraming {
  // #region Properties
  readonly width: number;

  readonly height: number;

  /** Side of a key at the depth of the target. */
  readonly unit: number;

  /** Place of the target in the picture. */
  readonly x: number;

  readonly y: number;
  // #endregion
}

/**
 * Class PadCamera
 * @class PadCamera
 *
 * @description
 * Perspective of the pad, both ways: from the pad to the picture for the drawing, and from the picture to
 * the pad for the pointer. Every result is written in place, so that a frame allocates nothing.
 */
export class PadCamera {
  // #region Properties
  /** From the pad to the clip space, column after column. */
  public readonly matrix: Float32Array = new Float32Array(16);

  /** Place of the camera. */
  public readonly position: Float32Array = new Float32Array(3);

  /** Direction of the last ray asked for. */
  public readonly direction: Float64Array = new Float64Array(3);

  /** Place of the last point projected, in CSS pixels from the corner of the picture. */
  public readonly point: Float64Array = new Float64Array(2);

  private readonly forward: Float64Array = new Float64Array(3);

  private readonly right: Float64Array = new Float64Array(3);

  private readonly up: Float64Array = new Float64Array(3);

  private readonly eye: Float64Array = new Float64Array(3);

  private x: number = 0;

  private y: number = 0;

  private focal: number = 1;
  // #endregion

  // #region Methods
  /**
   * Method aim
   *
   * @description
   * Turns the camera around its target. The target keeps its place in the picture, off its middle, without
   * turning the camera away: the pad keeps the same perspective in every room.
   *
   * @param {PadFraming} framing - Size of the picture and place of the target.
   * @param {number} yaw - Turn, in radians.
   * @param {number} tilt - Angle down, in radians.
   */
  public aim(framing: PadFraming, yaw: number, tilt: number): void {
    const { distance }: typeof CAMERA = CAMERA;
    const { forward, right, up, eye }: this = this;
    const ahead: number = Math.cos(tilt);
    const down: number = Math.sin(tilt);
    set(forward, Math.sin(yaw) * ahead, Math.cos(yaw) * ahead, -down);
    set(right, Math.cos(yaw), -Math.sin(yaw), 0);
    set(up, Math.sin(yaw) * down, Math.cos(yaw) * down, ahead);
    set(
      eye,
      TARGET[0] - at(forward, 0) * distance,
      TARGET[1] - at(forward, 1) * distance,
      TARGET[2] - at(forward, 2) * distance,
    );
    this.position.set(eye);
    this.x = framing.x;
    this.y = framing.y;
    this.focal = framing.unit * distance;

    const across: number = (2 * this.focal) / framing.width;
    const upwards: number = (2 * this.focal) / framing.height;
    const offX: number = (2 * framing.x) / framing.width - 1;
    const offY: number = 1 - (2 * framing.y) / framing.height;
    const depth: number = (FAR + NEAR) / (FAR - NEAR);
    const { matrix }: this = this;
    for (let axis: number = 0; axis < 3; axis++) {
      const away: number = at(forward, axis);
      matrix[axis * 4] = at(right, axis) * across + away * offX;
      matrix[axis * 4 + 1] = at(up, axis) * upwards + away * offY;
      matrix[axis * 4 + 2] = away * depth;
      matrix[axis * 4 + 3] = away;
    }
    const back: number = -dot(forward, eye);
    matrix[12] = -dot(right, eye) * across + back * offX;
    matrix[13] = -dot(up, eye) * upwards + back * offY;
    matrix[14] = back * depth - (2 * FAR * NEAR) / (FAR - NEAR);
    matrix[15] = back;
  }

  /**
   * Method project
   *
   * @description
   * Writes in `point` where a point of the pad falls in the picture.
   *
   * @param {number} x - Across the pad.
   * @param {number} y - Towards the back of the pad.
   * @param {number} z - Up.
   */
  public project(x: number, y: number, z: number): void {
    const away: number = this.along(this.forward, x, y, z);
    this.point[0] = this.x + (this.focal * this.along(this.right, x, y, z)) / away;
    this.point[1] = this.y - (this.focal * this.along(this.up, x, y, z)) / away;
  }

  /**
   * Method cast
   *
   * @description
   * Writes in `direction` the way from the camera to a point of the picture: the inverse of `project`.
   *
   * @param {number} left - From the left of the picture, in CSS pixels.
   * @param {number} top - From its top.
   */
  public cast(left: number, top: number): void {
    const across: number = (left - this.x) / this.focal;
    const upwards: number = (this.y - top) / this.focal;
    for (let axis: number = 0; axis < 3; axis++)
      this.direction[axis] =
        at(this.forward, axis) + at(this.right, axis) * across + at(this.up, axis) * upwards;
  }

  /** Distance of a point from the camera, along one of its axes. */
  private along(axis: Float64Array, x: number, y: number, z: number): number {
    const { eye }: this = this;
    return (
      at(axis, 0) * (x - at(eye, 0)) +
      at(axis, 1) * (y - at(eye, 1)) +
      at(axis, 2) * (z - at(eye, 2))
    );
  }
  // #endregion
}

/** Number of a vector whose length is known. */
function at(vector: Float64Array, axis: number): number {
  return vector[axis] ?? 0;
}

function set(vector: Float64Array, x: number, y: number, z: number): void {
  vector[0] = x;
  vector[1] = y;
  vector[2] = z;
}

function dot(a: Float64Array, b: Float64Array): number {
  return at(a, 0) * at(b, 0) + at(a, 1) * at(b, 1) + at(a, 2) * at(b, 2);
}

import {
  CAMERA,
  PadCamera,
  type PadFraming,
} from '@internal/content-web-ui/lib/tech-keys/pad/pad-camera';

const FRAMING: PadFraming = { width: 1000, height: 700, unit: 200, x: 640, y: 420 };

const POINTS: readonly (readonly [number, number, number])[] = [
  [0, 0, 0],
  [1.35, 1.35, 0.4],
  [3.5, 0.2, 0.66],
  [-0.7, 4.4, 0.4],
];

function camera(yaw: number = CAMERA.yaw, tilt: number = CAMERA.tilt): PadCamera {
  const made: PadCamera = new PadCamera();
  made.aim(FRAMING, yaw, tilt);
  return made;
}

/** Point of the picture that the card finds with the matrix. */
function drawn({ matrix }: PadCamera, point: readonly [number, number, number]): number[] {
  const clip: number[] = [0, 1, 2, 3].map((line: number): number =>
    [...point, 1].reduce(
      (sum: number, value: number, axis: number): number =>
        sum + value * (matrix[axis * 4 + line] ?? 0),
      0,
    ),
  );
  const [x = 0, y = 0, , w = 1]: number[] = clip;
  return [((x / w + 1) / 2) * FRAMING.width, ((1 - y / w) / 2) * FRAMING.height];
}

describe('PadCamera', (): void => {
  it('keeps its target in its place, however it turns', (): void => {
    for (const [yaw, tilt] of [
      [CAMERA.yaw, CAMERA.tilt],
      [-0.1, 0.7],
      [0.4, 1.2],
    ]) {
      const turned: PadCamera = camera(yaw, tilt);
      turned.project(1.35, 1.35, 0.4);
      expect(turned.point[0]).toBeCloseTo(FRAMING.x, 6);
      expect(turned.point[1]).toBeCloseTo(FRAMING.y, 6);
    }
  });

  it('projects a point where the matrix of the drawing puts it', (): void => {
    const seen: PadCamera = camera();
    for (const point of POINTS) {
      seen.project(...point);
      const [x, y]: number[] = drawn(seen, point);
      expect(seen.point[0]).toBeCloseTo(x ?? 0, 1);
      expect(seen.point[1]).toBeCloseTo(y ?? 0, 1);
    }
  });

  it('casts a ray back through the point it projected', (): void => {
    const seen: PadCamera = camera();
    for (const point of POINTS) {
      seen.project(...point);
      seen.cast(seen.point[0] ?? 0, seen.point[1] ?? 0);
      const { position, direction }: PadCamera = seen;
      const reach: number = (point[2] - (position[2] ?? 0)) / (direction[2] ?? 1);
      expect((position[0] ?? 0) + reach * (direction[0] ?? 0)).toBeCloseTo(point[0], 4);
      expect((position[1] ?? 0) + reach * (direction[1] ?? 0)).toBeCloseTo(point[1], 4);
    }
  });

  it('draws a key at the depth of the target as wide as its unit', (): void => {
    const seen: PadCamera = camera(0, CAMERA.tilt);
    seen.project(0.85, 1.35, 0.4);
    const left: number = seen.point[0] ?? 0;
    seen.project(1.85, 1.35, 0.4);
    expect((seen.point[0] ?? 0) - left).toBeCloseTo(FRAMING.unit, 6);
  });
});

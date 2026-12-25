import type { PadView } from '@internal/content-web-ui/lib/tech-keys/models/pad-view/pad-view.interface';
import { CAMERA, PadCamera } from '@internal/content-web-ui/lib/tech-keys/pad/pad-camera';
import {
  padPlacement,
  SWAY,
  type PadPlacement,
} from '@internal/content-web-ui/lib/tech-keys/pad/pad-placement';
import {
  CASE,
  CASE_EDGE,
  type PadGrid,
} from '@internal/content-web-ui/lib/tech-keys/pad/pad-shape';

const GRID: PadGrid = { columns: 4, rows: 5, dark: 4 };

const DESKTOP: PadView = {
  width: 1440,
  height: 720,
  narrow: false,
  words: [
    { right: 760, bottom: 330 },
    { right: 640, bottom: 460 },
    { right: 470, bottom: 620 },
  ],
};

const PHONE: PadView = {
  width: 390,
  height: 760,
  narrow: true,
  words: [{ right: 366, bottom: 440 }],
};

/** Every way the camera looks at most, and at rest. */
const LOOKS: readonly (readonly [number, number])[] = [-1, 0, 1].flatMap((side: number) =>
  [-1, 0, 1].map((fall: number): [number, number] => [
    CAMERA.yaw + side * (SWAY.yaw.drift + SWAY.yaw.lean),
    CAMERA.tilt + fall * (SWAY.tilt.drift + SWAY.tilt.lean),
  ]),
);

/** Left edge of the pad, in the room, from its front corner to its last row. */
function edge(placement: PadPlacement, yaw: number, tilt: number): [number, number][] {
  const camera: PadCamera = new PadCamera();
  camera.aim(placement, yaw, tilt);
  return Array.from({ length: 101 }, (_: unknown, index: number): [number, number] => {
    camera.project(CASE_EDGE, CASE_EDGE + (index / 100) * (GRID.rows + 0.4), CASE.top);
    return [placement.left + (camera.point[0] ?? 0), placement.top + (camera.point[1] ?? 0)];
  });
}

/** Words the pad covers, for one look of the camera. */
function covered(view: PadView, look: readonly [number, number]): PadView['words'][number][] {
  const line: [number, number][] = edge(padPlacement(view, GRID), ...look);
  return view.words.filter(({ right, bottom }: PadView['words'][number]): boolean =>
    line.some(([x, y]: [number, number]): boolean => x < right && y < bottom),
  );
}

describe('padPlacement', (): void => {
  it.each(LOOKS)('never covers a word, the camera at %f and %f', (yaw: number, tilt: number) => {
    expect(covered(DESKTOP, [yaw, tilt])).toEqual([]);
    expect(covered({ ...DESKTOP, width: 1920, height: 900 }, [yaw, tilt])).toEqual([]);
    expect(covered({ ...DESKTOP, width: 1100, height: 700 }, [yaw, tilt])).toEqual([]);
  });

  it('takes the height of a room without words', (): void => {
    const free: PadPlacement = padPlacement({ ...DESKTOP, words: [] }, GRID);
    const beside: PadPlacement = padPlacement(DESKTOP, GRID);
    expect(free.unit).toBeCloseTo(DESKTOP.height * 0.295, 6);
    expect(beside.unit).toBeLessThanOrEqual(free.unit);
  });

  it('slides out of a tight room rather than shrinking to nothing', (): void => {
    const tight: PadView = { ...DESKTOP, width: 860, words: [{ right: 800, bottom: 640 }] };
    const placement: PadPlacement = padPlacement(tight, GRID);
    expect(placement.unit).toBeCloseTo(84, 6);
    for (const look of LOOKS) expect(covered(tight, look)).toEqual([]);
  });

  it('shows the front corner on a phone', (): void => {
    for (const width of [360, 390, 430]) {
      const placement: PadPlacement = padPlacement({ ...PHONE, width }, GRID);
      for (const look of LOOKS) {
        const [corner]: [number, number][] = edge(placement, ...look);
        expect(corner?.[0]).toBeGreaterThanOrEqual(-1e-6);
        expect(corner?.[0]).toBeLessThan(width / 4);
      }
    }
  });

  it('covers its room from the pad to the bottom right corner, in whole pixels', (): void => {
    for (const view of [DESKTOP, PHONE]) {
      const { left, top, width, height, fade }: PadPlacement = padPlacement(view, GRID);
      expect([left, top, width, height].every(Number.isInteger)).toBe(true);
      expect(left).toBeGreaterThanOrEqual(0);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(left + width).toBe(view.width);
      expect(top + height).toBe(view.height);
      expect(fade > 0).toBe(left > 0);
    }
  });
});

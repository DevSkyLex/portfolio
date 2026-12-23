import { blur } from '@internal/content-web-ui/lib/tech-keys/pad/pad-engraving';
import {
  cutLogo,
  LOGO_BOX,
  measureLogo,
  type LogoCut,
  type LogoMeasure,
} from '@internal/content-web-ui/lib/tech-keys/pad/pad-logo';

const SIDE: number = 96;

/** Drawing whose ink is told by a function of its place, in units of the view box. */
function drawing(inked: (x: number, y: number) => boolean): Uint8Array {
  const unit: number = LOGO_BOX / SIDE;
  return Uint8Array.from({ length: SIDE * SIDE }, (_: unknown, index: number): number =>
    inked(((index % SIDE) + 0.5) * unit, (Math.floor(index / SIDE) + 0.5) * unit) ? 255 : 0,
  );
}

function measured(inked: (x: number, y: number) => boolean): LogoMeasure {
  const measure: LogoMeasure | null = measureLogo(drawing(inked), SIDE);
  if (!measure) throw new Error('The drawing is empty.');
  return measure;
}

/** Side of the drawing once engraved, in shares of its square. */
function sizeOf(measure: LogoMeasure): number {
  return cutLogo(measure).scale * Math.max(measure.width, measure.height);
}

const SQUARE: LogoMeasure = measured((): boolean => true);

const RING: LogoMeasure = measured((x: number, y: number): boolean => {
  const far: number = Math.hypot(x - 12, y - 12);
  return far < 11 && far > 10.5;
});

describe('measureLogo', (): void => {
  it('finds the bounds and the middle of a drawing', (): void => {
    const { x, y, width, height }: LogoMeasure = measured(
      (across: number, along: number): boolean =>
        across > 4 && across < 10 && along > 6 && along < 22,
    );
    expect([x, y, width, height]).toEqual([7, 14, 6, 16]);
  });

  it('counts the holes of an outline', (): void => {
    expect(RING.outline).toBeGreaterThan(Math.PI * 11 ** 2 * 0.95);
    expect(RING.outline).toBeLessThan(Math.PI * 11 ** 2 * 1.05);
  });

  it('tells a thin line from a mass', (): void => {
    expect(RING.stroke).toBeGreaterThan(0.3);
    expect(RING.stroke).toBeLessThan(0.7);
    expect(SQUARE.stroke).toBeGreaterThan(5);
  });

  it('finds nothing in an empty drawing', (): void => {
    expect(
      measureLogo(
        drawing((): boolean => false),
        SIDE,
      ),
    ).toBeNull();
  });
});

describe('cutLogo', (): void => {
  it('makes a thin line bolder, and never deeper than it is wide', (): void => {
    const thin: LogoCut = cutLogo(RING);
    const full: LogoCut = cutLogo(SQUARE);
    expect(thin.bolder).toBeGreaterThan(0.5);
    expect(full.bolder).toBe(0);
    expect(thin.depth).toBeLessThan(full.depth);
    expect(thin.depth).toBeLessThan((RING.stroke + thin.bolder) * thin.scale);
  });

  it('draws a small logo larger than its box says, and a full square smaller', (): void => {
    const small: LogoMeasure = measured(
      (x: number, y: number): boolean => Math.abs(x - 12) < 6 && Math.abs(y - 12) < 6,
    );
    expect(cutLogo(small).scale).toBeGreaterThan(cutLogo(SQUARE).scale);
    expect(sizeOf(small)).toBeLessThan(sizeOf(SQUARE));
    expect(sizeOf(small)).toBeGreaterThan(sizeOf(SQUARE) / 2);
  });

  it('leaves room around the longest logo', (): void => {
    const long: LogoMeasure = measured((_: number, y: number): boolean => Math.abs(y - 12) < 2);
    expect(sizeOf(long)).toBeLessThanOrEqual(0.88);
  });
});

describe('blur', (): void => {
  it('spreads a point around it and keeps its light', (): void => {
    const side: number = 21;
    const picture: Float32Array = new Float32Array(side * side);
    const middle: number = 10 * side + 10;
    picture[middle] = 100;
    blur(picture, side, 2);
    const sum: number = picture.reduce((total: number, value: number): number => total + value, 0);
    expect(sum).toBeCloseTo(100, 2);
    expect(picture[middle]).toBeLessThan(100);
    expect(picture[middle + 1]).toBeCloseTo(picture[middle - 1] ?? -1, 4);
    expect(picture[middle + side]).toBeCloseTo(picture[middle + 1] ?? -1, 4);
    expect(picture[0]).toBe(0);
  });
});

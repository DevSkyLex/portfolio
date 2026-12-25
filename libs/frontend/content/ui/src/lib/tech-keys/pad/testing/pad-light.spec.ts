import {
  EXPOSURE,
  keyLight,
  type KeyLight,
} from '@internal/content-web-ui/lib/tech-keys/pad/pad-light';

/** Share of each part of a colour in its strongest one. */
function shares(light: readonly number[]): number[] {
  const most: number = Math.max(...light);
  return light.map((part: number): number => part / most);
}

describe('keyLight', (): void => {
  it('keeps the hue of the brand', (): void => {
    const { from }: KeyLight = keyLight(['#ff8000', '#ff8000']);
    const [red, green, blue]: number[] = shares(from);
    expect(red).toBe(1);
    expect(green).toBeCloseTo(0.216, 2);
    expect(blue).toBe(0);
  });

  it('keeps a deep colour darker than a light one, but closer than it is', (): void => {
    const deep: number = Math.max(...keyLight(['#3178c6', '#3178c6']).from);
    const light: number = Math.max(...keyLight(['#e9eaec', '#e9eaec']).from);
    expect(deep).toBeLessThan(light);
    expect(deep / light).toBeGreaterThan(0.6);
  });

  it('prints the logo of a deep colour darker than the one of a light colour', (): void => {
    const printed = (hue: string): number => {
      const { from, glow }: KeyLight = keyLight([hue, hue]);
      return 1 - Math.exp(-Math.max(...from) * glow * EXPOSURE);
    };
    expect(printed('#e9eaec')).toBeLessThanOrEqual(0.97);
    expect(printed('#3178c6')).toBeLessThan(printed('#e9eaec'));
  });

  it('goes from one hue to the other', (): void => {
    const { from, to }: KeyLight = keyLight(['#ff0000', '#0000ff']);
    expect(from[0]).toBeGreaterThan(0);
    expect(from[2]).toBe(0);
    expect(to[0]).toBe(0);
    expect(to[2]).toBeGreaterThan(0);
  });

  it('gives a black hue a number', (): void => {
    const { from, glow }: KeyLight = keyLight(['#000000', '#000000']);
    expect(from).toEqual([0, 0, 0]);
    expect(Number.isFinite(glow)).toBe(true);
  });
});

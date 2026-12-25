/** How bright the pictures are printed: the shader of the last pass uses the same number. */
export const EXPOSURE: number = 1.55;

/** Share of the brightness of a hue that its logo and its light keep: a dark brand colour stays darker. */
const LOGO_CONTRAST: number = 0.6;
const LIGHT_CONTRAST: number = 0.65;

/** Power of the light of the brightest hue, and the brightest colour a logo reaches. */
const LIGHT_POWER: number = 0.92;
const LOGO_CEILING: number = 0.97;

/**
 * Interface KeyLight
 * @interface KeyLight
 *
 * @description
 * Light of a key, in linear red, green and blue.
 */
export interface KeyLight {
  // #region Properties
  /** Light it throws around it, from one end of its colours to the other. */
  readonly from: readonly [number, number, number];

  readonly to: readonly [number, number, number];

  /** What this light is multiplied by for the logo to be printed in the colour of the brand. */
  readonly glow: number;
  // #endregion
}

/** Linear light of a colour written `#rrggbb`. */
function linear(hue: string): [number, number, number] {
  const part = (start: number): number => {
    const value: number = Number.parseInt(hue.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return [part(1), part(3), part(5)];
}

/** Light of one end, and how much brighter its logo is. */
function shine(hue: string): { light: [number, number, number]; glow: number } {
  const [red, green, blue]: [number, number, number] = linear(hue);
  const brightest: number = Math.max(red, green, blue, 1e-3);
  const power: number = LIGHT_POWER * brightest ** LIGHT_CONTRAST;
  const scale: number = power / brightest;
  // The last pass prints a light `l` as `1 - exp(-l * EXPOSURE)`: this is the way back from the print.
  const printed: number = Math.min(LOGO_CEILING, brightest ** LOGO_CONTRAST);
  return {
    light: [red * scale, green * scale, blue * scale],
    glow: -Math.log(1 - printed) / EXPOSURE / power,
  };
}

/**
 * Function keyLight
 *
 * @description
 * Light of a technology from its two hues. The hue stays the one of the brand; its brightness is brought
 * closer to the others, so that a deep blue still lights the pad without turning into a sky blue.
 *
 * @param {readonly [string, string]} hues - Two colours, as `#rrggbb`.
 *
 * @returns {KeyLight} Light of the key.
 */
export function keyLight(hues: readonly [string, string]): KeyLight {
  const [from, to]: ReturnType<typeof shine>[] = hues.map(shine);
  return {
    from: from?.light ?? [0, 0, 0],
    to: to?.light ?? [0, 0, 0],
    glow: ((from?.glow ?? 0) + (to?.glow ?? 0)) / 2,
  };
}

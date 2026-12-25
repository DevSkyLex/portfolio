import {
  NEUTRAL_HUES,
  TECH_HUES,
} from '@internal/content-web-ui/lib/tech-keys/constants/tech-hues.constants';
import { techKey } from '@internal/content-web-ui/lib/tech/utils/tech-key/tech-key.utils';

/**
 * Function techHues
 *
 * @description
 * Hues of the light of a technology, whatever its spelling.
 *
 * @param {string} tech - Technology key or a spelling of it.
 *
 * @returns {readonly [string, string]} Two ends of a gradient, as `#rrggbb`.
 */
export function techHues(tech: string): readonly [string, string] {
  const key: string = techKey(tech);
  return Object.hasOwn(TECH_HUES, key) ? (TECH_HUES[key] ?? NEUTRAL_HUES) : NEUTRAL_HUES;
}

/**
 * Function hasTechHue
 *
 * @description
 * Whether a technology has a hue of its own; the others are neutral.
 *
 * @param {string} tech - Technology key or a spelling of it.
 *
 * @returns {boolean} False for a white or black brand, and for an unknown technology.
 */
export function hasTechHue(tech: string): boolean {
  return techHues(tech) !== NEUTRAL_HUES;
}

/**
 * Function huedTechs
 *
 * @description
 * Technologies that have a hue of their own.
 *
 * @returns {readonly string[]} Catalogue keys.
 */
export function huedTechs(): readonly string[] {
  return Object.keys(TECH_HUES);
}

/**
 * Function techLight
 *
 * @description
 * Colour of the room while a technology is lit: the middle of its hues.
 *
 * @param {string} tech - Technology key or a spelling of it.
 *
 * @returns {string} CSS colour, the same on the server and in the browser.
 */
export function techLight(tech: string): string {
  const [from, to]: readonly [string, string] = techHues(tech);
  const channels: number[] = [1, 3, 5].map((start: number): number =>
    Math.round(
      (Number.parseInt(from.slice(start, start + 2), 16) +
        Number.parseInt(to.slice(start, start + 2), 16)) /
        2,
    ),
  );
  return `rgb(${channels.join(' ')})`;
}

/**
 * Function techTint
 *
 * @description
 * Hues that a technology lends to the site: a neutral one lends the ink of the theme.
 *
 * @param {string} tech - Technology key or a spelling of it.
 *
 * @returns {readonly [string, string]} Two CSS colours, the same one twice for a plain hue.
 */
export function techTint(tech: string): readonly [string, string] {
  return hasTechHue(tech) ? techHues(tech) : ['var(--fg)', 'var(--fg)'];
}

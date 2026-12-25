/**
 * Constant AURORA_TOKENS
 *
 * @description
 * Names of the brand hues, for the logo and the highlighting of code. Their computed
 * values follow the theme applied to the element on which they are read.
 */
export const AURORA_TOKENS: readonly [
  '--aurora-pink',
  '--aurora-violet',
  '--aurora-blue',
  '--aurora-cyan',
] = ['--aurora-pink', '--aurora-violet', '--aurora-blue', '--aurora-cyan'] as const;

/**
 * Type AuroraToken
 *
 * @description
 * One of the brand hues.
 */
export type AuroraToken = (typeof AURORA_TOKENS)[number];

/**
 * Type ColorToken
 *
 * @description
 * Orbite colour custom property that a script can read: the brand hues, the background, text and
 * border greys, and the ink of focus and selection.
 */
export type ColorToken =
  | AuroraToken
  | '--surface'
  | '--surface-raised'
  | '--fg'
  | '--fg-muted'
  | '--fg-faint'
  | '--border'
  | '--accent';

/**
 * Function readToken
 *
 * @description
 * Reads the resolved custom property from an element after its active theme has
 * been applied. Whitespace surrounding the computed value is removed.
 *
 * @param {Element} element - Element whose computed styles provide the active theme.
 * @param {ColorToken} token - Name of the Orbite color custom property to read.
 * @returns {string} Computed token value, or an empty string when it is unset.
 */
export function readToken(element: Element, token: ColorToken): string {
  return getComputedStyle(element).getPropertyValue(token).trim();
}

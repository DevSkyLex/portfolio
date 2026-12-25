/**
 * Interface PadKey
 * @interface PadKey
 *
 * @description
 * One key of the pad: its place, and the technology printed on it.
 */
export interface PadKey {
  // #region Properties
  /** Catalogue key of the technology; a blank key has none. */
  readonly tech: string | null;

  /** Column, from the left. */
  readonly column: number;

  /** Row, from the edge of the page to the back. */
  readonly row: number;

  /** Whether it carries a main technology: its logo is brighter, and it lights up in turn while no key is left down. */
  readonly leading: boolean;

  /** The two ends of the light of the technology, as `#rrggbb`; the same one twice for a plain hue. */
  readonly hues: readonly [string, string];
  // #endregion
}

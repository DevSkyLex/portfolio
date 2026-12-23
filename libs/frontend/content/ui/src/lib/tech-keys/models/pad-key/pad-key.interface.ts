/**
 * Interface PadKey
 * @interface PadKey
 *
 * @description
 * One key of the pad: its place, and the technology engraved in it.
 */
export interface PadKey {
  // #region Properties
  /** Catalogue key of the technology; a blank key has none. */
  readonly tech: string | null;

  /** Column, from the left. */
  readonly column: number;

  /** Row, from the edge of the page to the back. */
  readonly row: number;

  /** Whether the key takes part in the sequence that the pad plays by itself. */
  readonly leading: boolean;

  /** The two ends of the light of the technology, as `#rrggbb`; the same one twice for a plain hue. */
  readonly hues: readonly [string, string];
  // #endregion
}

/**
 * Interface PadPlace
 * @interface PadPlace
 *
 * @description
 * Where the pad stands in its room, for the light around it.
 */
export interface PadPlace {
  // #region Properties
  /** Middle of the light at the foot of the pad, in CSS pixels from the left of the room. */
  readonly foot: number;

  /** Side of a key at the front, in CSS pixels. */
  readonly unit: number;
  // #endregion
}

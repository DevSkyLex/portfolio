/**
 * Interface PadView
 * @interface PadView
 *
 * @description
 * Room the pad is given, in CSS pixels.
 */
export interface PadView {
  // #region Properties
  readonly width: number;

  readonly height: number;

  /** Whether the words stand above the pad instead of beside it. */
  readonly narrow: boolean;

  /** Boxes of the words on the left, from the corner of the room: the pad never comes under them. */
  readonly words: readonly {
    readonly right: number;
    readonly bottom: number;
  }[];
  // #endregion
}

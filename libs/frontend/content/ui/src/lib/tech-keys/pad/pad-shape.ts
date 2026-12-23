import type { PadKey } from '@internal/content-web-ui/lib/tech-keys/models/pad-key/pad-key.interface';

/**
 * Constant KEY
 *
 * @description
 * Shape of a key. The unit of the whole drawing is the step from a key to the next one; heights start at
 * the bottom of the pad.
 */
export const KEY: {
  readonly top: number;
  readonly travel: number;
  readonly foot: number;
  readonly shoulder: number;
  readonly bevel: number;
  readonly hollow: number;
} = { top: 0.66, travel: 0.29, foot: 0.455, shoulder: 0.425, bevel: 0.07, hollow: 0.1 };

/**
 * Constant CASE
 *
 * @description
 * Shape of the frame around the keys: the gap it leaves beside them, its width, and how high it stands.
 * The skirt goes down behind the edge of the page.
 */
export const CASE: {
  readonly gap: number;
  readonly wall: number;
  readonly top: number;
  readonly skirt: number;
  readonly bevel: number;
  readonly lip: number;
} = { gap: 0.03, wall: 0.2, top: 0.4, skirt: 0.9, bevel: 0.05, lip: 0.03 };

/** Outer edge of the frame, from the middle of the first row or column. */
export const CASE_EDGE: number = -0.5 - CASE.gap - CASE.wall;

/**
 * Constant LOGO_SPAN
 *
 * @description
 * Side of the square of a key that carries its engraving.
 */
export const LOGO_SPAN: number = 0.542;

/**
 * Interface PadGrid
 * @interface PadGrid
 *
 * @description
 * Extent of a pad, whatever its number of keys.
 */
export interface PadGrid {
  // #region Properties
  readonly columns: number;

  readonly rows: number;

  /** Row that is lost in the dark. A shallow pad keeps its light: its dark starts past its last row. */
  readonly dark: number;
  // #endregion
}

/**
 * Function padGrid
 *
 * @description
 * Extent of the pad that holds these keys, from the first column and the first row.
 *
 * @param {readonly PadKey[]} keys - Keys of the pad.
 *
 * @returns {PadGrid} At least one column and one row.
 */
export function padGrid(keys: readonly PadKey[]): PadGrid {
  let columns: number = 1;
  let rows: number = 1;
  for (const { column, row } of keys) {
    columns = Math.max(columns, column + 1);
    rows = Math.max(rows, row + 1);
  }
  return { columns, rows, dark: Math.max(rows - 1, 2.5) };
}

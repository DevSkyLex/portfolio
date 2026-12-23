import type { PadKey } from '@internal/content-web-ui/lib/tech-keys/models/pad-key/pad-key.interface';

/** Hues of the keys of the specs. */
const HUES: readonly [string, string] = ['#3178c6', '#e0234e'];

/**
 * Function padRows
 *
 * @description
 * Keys of a pad written as it is seen from above, its first row at the edge of the page.
 *
 * @param {readonly (readonly (string | null)[])[]} rows - Technologies, null for a blank key.
 * @param {readonly string[]} leading - Technologies that light up in turn.
 *
 * @returns {PadKey[]} Every key, row after row.
 */
export function padRows(
  rows: readonly (readonly (string | null)[])[],
  leading: readonly string[] = [],
): PadKey[] {
  return rows.flatMap((techs: readonly (string | null)[], row: number): PadKey[] =>
    techs.map((tech: string | null, column: number): PadKey => ({
      tech,
      column,
      row,
      leading: tech !== null && leading.includes(tech),
      hues: HUES,
    })),
  );
}

import type { PadKey } from '@internal/content-web-ui/lib/tech-keys/models/pad-key/pad-key.interface';
import { NEUTRAL_HUES } from '@internal/content-web-ui/lib/tech-keys/constants/tech-hues.constants';
import { techHues } from '@internal/content-web-ui/lib/tech-keys/utils/tech-hues/tech-hues.utils';
import { hasTechLogo } from '@internal/content-web-ui/lib/tech/utils/has-tech-logo/has-tech-logo.utils';
import { techKey } from '@internal/content-web-ui/lib/tech/utils/tech-key/tech-key.utils';

const COLUMNS: number = 4;

/** The last row is lost in the dark. */
const ROWS: number = 5;

/**
 * Column and row of the printed keys, the best seen first: the two rows in the light, then the ones around
 * them. The last row stays blank.
 */
const PLACES: readonly (readonly [number, number])[] = [
  [0, 2],
  [1, 2],
  [2, 2],
  [0, 1],
  [1, 1],
  [2, 1],
  [0, 0],
  [1, 0],
  [2, 0],
  [3, 2],
  [3, 1],
  [0, 3],
  [1, 3],
  [2, 3],
  [3, 0],
  [3, 3],
];

/**
 * Function padKeys
 *
 * @description
 * Keys of the pad: the leading technologies in the middle, in reading order, the others around them, and
 * blank keys where there is none left. A technology without a logo has no key.
 *
 * @param {readonly string[]} leading - Main technologies, whose logos are the brightest.
 * @param {readonly string[]} others - Technologies printed around them.
 *
 * @returns {PadKey[]} Every key, row after row from the edge of the page.
 */
export function padKeys(leading: readonly string[], others: readonly string[]): PadKey[] {
  const first: Set<string> = new Set<string>(leading.map(techKey));
  const printed: string[] = [...new Set<string>([...first, ...others.map(techKey)])].filter(
    hasTechLogo,
  );
  const places: Map<string, string> = new Map<string, string>(
    PLACES.slice(0, printed.length).map(
      ([column, row]: readonly [number, number], index: number): [string, string] => [
        `${column} ${row}`,
        printed[index] ?? '',
      ],
    ),
  );
  return Array.from({ length: COLUMNS * ROWS }, (_: unknown, index: number): PadKey => {
    const column: number = index % COLUMNS;
    const row: number = Math.floor(index / COLUMNS);
    const tech: string | null = places.get(`${column} ${row}`) ?? null;
    return {
      tech,
      column,
      row,
      leading: tech !== null && first.has(tech),
      hues: tech === null ? NEUTRAL_HUES : techHues(tech),
    };
  });
}

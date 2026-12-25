/** Advance of the letters of the title in `em`, its tracking included: five families of close widths. */
const ADVANCES: readonly (readonly [RegExp, number])[] = [
  [/[\s.,'’!]/, 0.19],
  [/[iîïIÎÏlj:;()]/, 0.24],
  [/[ftr1-]/, 0.37],
  [/[mwMWæœ@%—]/, 0.84],
  [/\p{Lu}/u, 0.64],
];
const OTHER_ADVANCE: number = 0.55;

/** Widest line that a phone of 320 px holds, in `em` of the title. */
const ROOM: number = 7.8;

/** Width of a line, never under the real one but for letters that no sentence repeats. */
const width = (line: string): number =>
  Array.from(
    line,
    (letter: string): number =>
      ADVANCES.find(([family]: readonly [RegExp, number]): boolean => family.test(letter))?.[1] ??
      OTHER_ADVANCE,
  ).reduce((total: number, advance: number): number => total + advance, 0);

/**
 * Function titleScale
 *
 * @description
 * Size of the title of the first screen beside the one of its drawing, for lines that the owner wrote (D61): each holds on
 * one line at every width, and clear of the keys. By the width of the letters, not by their number: 24 wide ones take
 * a third more room than 24 narrow ones.
 *
 * @param {readonly (string | null)[]} lines - Lines of the owner; null for those of the site, which fit.
 *
 * @returns {number | null} Factor under 1; null keeps the size of the drawing.
 */
export function titleScale(lines: readonly (string | null)[]): number | null {
  const widest: number = Math.max(...lines.map((line: string | null): number => width(line ?? '')));
  return widest > ROOM ? Math.floor((ROOM / widest) * 1000) / 1000 : null;
}

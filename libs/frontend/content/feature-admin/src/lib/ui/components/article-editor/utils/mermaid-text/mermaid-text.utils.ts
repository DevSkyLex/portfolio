/** Text whose characters each remember the line of the source that they come from. */
interface MermaidText {
  readonly text: string;
  readonly lines: readonly number[];
}

/** What Mermaid takes out before it reads a source, in its order: front matter, directives, comments, leading blanks. */
const CUTS: readonly RegExp[] = [
  /^\s*---[^\S\n]*\n[\s\S]*?\n[^\S\n]*---[^\S\n]*(?:\n|$)/g,
  /%%\{[\s\S]*?\}%%/g,
  /^\s*%%(?!\{)[^\n]+\n?/gm,
  /^\s+/g,
];

function cut({ lines, text }: MermaidText, pattern: RegExp): MermaidText {
  let rest: string = '';
  let kept: readonly number[] = [];
  let at: number = 0;
  for (const match of text.matchAll(pattern)) {
    rest += text.slice(at, match.index);
    kept = kept.concat(lines.slice(at, match.index));
    at = match.index + match[0].length;
  }
  return at === 0
    ? { text, lines }
    : { text: rest + text.slice(at), lines: kept.concat(lines.slice(at)) };
}

/**
 * Function mermaidText
 *
 * @description
 * Text that Mermaid parses, without front matter, directives nor comments, and the line of the source behind each of its
 * characters: the lines of its errors are those of this text.
 *
 * @param {string} source - Mermaid source.
 *
 * @returns {MermaidText} Text and the 1-based source line of each character.
 */
export function mermaidText(source: string): MermaidText {
  const text: string = source.replace(/\r\n?/g, '\n');
  let line: number = 1;
  const lines: number[] = Array.from(
    { length: text.length },
    (_: unknown, index: number): number => (text[index - 1] === '\n' ? ++line : line),
  );
  return CUTS.reduce(cut, { text, lines });
}

/**
 * Function mermaidSourceLine
 *
 * @description
 * Line of the source behind a line that Mermaid reports, held inside the text: an unfinished source is reported one line
 * after its end.
 *
 * @param {string} source - Mermaid source.
 * @param {number} reported - 1-based line of the text that Mermaid parsed.
 *
 * @returns {number} 1-based line of the source.
 */
export function mermaidSourceLine(source: string, reported: number): number {
  const { lines, text }: MermaidText = mermaidText(source);
  const rows: readonly string[] = text.trimEnd().split('\n');
  const before: readonly string[] = rows.slice(0, Math.min(Math.max(reported, 1), rows.length) - 1);
  const start: number = before.reduce(
    (sum: number, row: string): number => sum + row.length + 1,
    0,
  );
  return lines[start] ?? 1;
}

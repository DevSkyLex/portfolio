import type { DiagramKindId } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-kind-id.type';
import type { MermaidBox } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/mermaid-box.interface';
import type { MermaidColour } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/mermaid-colour.type';
import type { SourceEdit } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/source-edit.interface';

/** One naming of a box on a line. */
interface Mention {
  readonly name: string;
  readonly start: number;
  /** End of its name and of its shape, where a class goes. */
  readonly end: number;
  /** Class as written, colons included, or nothing. */
  readonly style: string;
  /** Whether Mermaid reads a class there. */
  readonly open: boolean;
}

/** What the reader of a kind does with the lines that it was given before. */
interface Reading {
  /** Whether the line is inside a text or a list of members, which name no box. */
  inside: boolean;
}

const COLOURS: readonly string[] = [
  'accent',
  'muted',
  'success',
  'danger',
] satisfies MermaidColour[];

/** Lines of any kind that name no box: comments, texts for the reader and definitions of classes. */
const APART: RegExp =
  /^\s*(?:%%|---|accTitle|accDescr|title\b|direction\b|classDef\b|cssClass\b|style\b|linkStyle\b|click\b|callback\b|link\b|note\b|end\b|flowchart|graph\b|stateDiagram|classDiagram)/;

function mention(match: RegExpExecArray, start: number, style: string, open: boolean): Mention {
  return {
    name: match[1] ?? '',
    start,
    end: start + match[0].length - style.length,
    style,
    open,
  };
}

/** Hides pieces of a line without moving the others. */
function hide(line: string, pattern: RegExp): string {
  return line.replace(pattern, (piece: string): string => ' '.repeat(piece.length));
}

const FLOW_BOX: RegExp =
  /([\p{L}\p{N}_](?:[\p{L}\p{N}_.]|-(?![-.>]))*)(?:@\{[^}]*\}|\[[^\]]*\]+|\([^)]*\)+|\{[^}]*\}+|>[^\]]*\])?(:::[\w-]+)?/gu;

function flowchart(line: string): readonly Mention[] {
  if (/^\s*(?:subgraph|class)\b/.test(line)) return [];
  const boxes: string = [
    /"[^"]*"/g,
    /\|[^|]*\|/g,
    // The text inside an arrow, then the arrow.
    /(?<![-=.])(?:--|==|-\.)\s+.*?\s+(?=-->|---|==>|===|\.->|\.-)/g,
    /(?:(?<=\s)[xo]|<)?(?:--+|==+|-?\.+-|~~~+)(?:>|[xo](?=[\s|]|$))?/g,
  ].reduce(hide, line);
  return [...boxes.matchAll(FLOW_BOX)].map((match: RegExpExecArray): Mention =>
    mention(match, match.index, match[2] ?? '', true),
  );
}

function state(line: string): readonly Mention[] {
  // A state that holds others takes no class.
  if (/\{\s*$/.test(line) || /^\s*(?:class|hide|scale|--)/.test(line)) return [];
  const named: RegExpExecArray | null = /(?<=^\s*state\s+"[^"]*"\s+as\s+)([^\s:]+)/d.exec(line);
  if (named) return [mention(named, named.index, '', false)];
  const [path = '']: readonly string[] = /^(?:[^:]|:::)*/.exec(line) ?? [];
  const link: boolean = path.includes('-->');
  // The class of a state is lost on the line that gives its text.
  const open: boolean = link || path.length === line.length;
  return [
    ...hide(path, /-->|\[\*\]|<<\w+>>|^\s*state\s/g).matchAll(/([^\s:]+?)(:::[\w-]+)?(?=\s|$)/g),
  ].map((match: RegExpExecArray): Mention => mention(match, match.index, match[2] ?? '', open));
}

function classes(line: string): readonly Mention[] {
  const own: RegExpExecArray | null =
    /(?<=^\s*class\s+)([\p{L}\p{N}_-]+)(?:~[^~]*~)?(?:\s*\["[^"]*"\])?(:::[\w-]+)?/u.exec(line);
  if (own) return [mention(own, own.index, own[2] ?? '', true)];
  const [path = '']: readonly string[] = /^[^:]*/.exec(line) ?? [];
  return [
    ...hide(
      path,
      /"[^"]*"|<<[^>]*>>|(?:<\||[*o<])?(?:--|\.\.)(?:\|>|[*o>])?|\bnamespace\s.*/g,
    ).matchAll(/([\p{L}\p{N}_-]+)(?:~[^~]*~)?/gu),
  ].map((match: RegExpExecArray): Mention => mention(match, match.index, '', false));
}

/** How each kind whose boxes take a colour is read, and what names a box on a line of its own. */
const READERS: Partial<
  Record<
    DiagramKindId,
    { readonly read: (line: string) => readonly Mention[]; readonly word: string }
  >
> = {
  flowchart: { read: flowchart, word: '' },
  state: { read: state, word: '' },
  class: { read: classes, word: 'class ' },
};

/** Whether a line opens a text or a list of members that names no box, up to its closing brace. */
const OPENS: RegExp = /^\s*accDescr\s*\{[^}]*$|^\s*class\s[^{]*\{[^}]*$/;

/**
 * Function mermaidBoxAt
 *
 * @description
 * Box that the caret designates: the one that it touches, else the last one before it on its line, else the first of the
 * line. Its colour is read, and goes, where Mermaid accepts it: there, at another naming of the box, or on a new line.
 *
 * @param {string} source - Mermaid source.
 * @param {number} caret - Offset of the caret.
 * @param {DiagramKindId} kind - Kind of the diagram.
 *
 * @returns {MermaidBox | null} Box, or `null` on a line without one and for a kind whose boxes take no colour.
 */
export function mermaidBoxAt(
  source: string,
  caret: number,
  kind: DiagramKindId,
): MermaidBox | null {
  const reader: (typeof READERS)[DiagramKindId] = READERS[kind];
  if (!reader) return null;
  const mentions: Mention[] = [];
  const reading: Reading = { inside: false };
  let near: readonly Mention[] = [];
  let start: number = 0;
  for (const line of source.split('\n')) {
    const read: readonly Mention[] =
      reading.inside || APART.test(line)
        ? []
        : reader.read(line).map((found: Mention): Mention => ({
            ...found,
            start: found.start + start,
            end: found.end + start,
          }));
    if (OPENS.test(line)) reading.inside = true;
    else if (line.includes('}')) reading.inside = false;
    if (caret >= start && caret <= start + line.length) near = read;
    mentions.push(...read);
    start += line.length + 1;
  }
  const box: Mention | undefined =
    near.find(
      ({ end, start, style }: Mention): boolean => caret >= start && caret <= end + style.length,
    ) ??
    near.filter(({ start }: Mention): boolean => caret >= start).at(-1) ??
    near[0];
  if (!box) return null;
  const same: readonly Mention[] = [box, ...mentions].filter(
    ({ name, open }: Mention): boolean => open && name === box.name,
  );
  const place: Mention | undefined =
    same.find(({ style }: Mention): boolean => style !== '') ?? same[0];
  const colour: string = place?.style.slice(3) ?? '';
  return {
    name: box.name,
    colour: COLOURS.includes(colour) ? (colour as MermaidColour) : null,
    from: place?.end ?? source.trimEnd().length,
    to: place ? place.end + place.style.length : source.trimEnd().length,
    lead: place ? '' : `\n  ${reader.word}${box.name}`,
  };
}

/**
 * Function colourMermaidBox
 *
 * @description
 * Gives a colour to a box, or takes it away when the box has it already.
 *
 * @param {MermaidBox} box - Box of the caret.
 * @param {MermaidColour} colour - Colour pressed.
 *
 * @returns {SourceEdit} Change, with the caret still on the box.
 */
export function colourMermaidBox(box: MermaidBox, colour: MermaidColour): SourceEdit {
  const text: string = box.colour === colour ? '' : `${box.lead}:::${colour}`;
  return {
    from: box.from,
    to: box.to,
    text,
    select: [box.from + text.length, box.from + text.length],
  };
}

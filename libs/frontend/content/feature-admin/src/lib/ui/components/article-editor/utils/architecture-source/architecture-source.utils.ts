import type { SiteLocale } from '@vfortin/content-web-data-access/admin';
import type { ArchitecturePiece } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/architecture-piece.type';
import type { SourceEdit } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/source-edit.interface';

/** Pieces that bear a name. */
type NamedPiece = Exclude<ArchitecturePiece, 'link'>;

/** One line of the source, read just enough to write beside it: a source being written is often broken. */
interface SourceLine {
  readonly kind: 'blank' | 'close' | 'group' | 'link' | 'node' | 'other' | 'setting';
  readonly start: number;
  readonly end: number;
  /** Text without its comment, its quoted texts hidden: the offsets are those of the line. */
  readonly code: string;
  /** Name that an element or a group declares, or key of a setting. */
  readonly name: string;
  /** Names of the groups that hold the line, the outermost first. */
  readonly around: readonly string[];
}

/** Name and text of a new piece, in the language of the article: both are content that its author changes. */
const PIECES: Readonly<
  Record<SiteLocale, Readonly<Record<NamedPiece, readonly [name: string, label: string]>>>
> = {
  fr: {
    node: ['element', 'Élément'],
    store: ['base', 'Base de données'],
    person: ['personne', 'Personne'],
    group: ['groupe', 'Groupe'],
  },
  en: {
    node: ['element', 'Element'],
    store: ['database', 'Database'],
    person: ['person', 'Person'],
    group: ['group', 'Group'],
  },
};

/** What follows the text of a new piece on its line. */
const ENDINGS: Readonly<Record<NamedPiece, string>> = {
  node: '',
  store: ' {icon: database; shape: store}',
  person: ' {icon: user; shape: person}',
  group: ' {',
};

/** Names of the grammar, which name neither an element nor a group. */
const SETTINGS: readonly string[] = ['direction', 'description', 'icon', 'note', 'shape', 'style'];

const LINK: RegExp = /<->|<-|->|--/;

/** Value of an icon among the precisions of an element, or on its own line of a group. */
const NODE_ICON: RegExp = /([{;]\s*icon\s*:\s*)[^;}]*?(?=\s*[;}])/;
const GROUP_ICON: RegExp = /^(\s*icon\s*:\s*).*$/;

function classify(code: string): Pick<SourceLine, 'kind' | 'name'> {
  const text: string = code.trim();
  if (text === '}') return { kind: 'close', name: '' };
  const head: string = (/^[^:{]*/.exec(text)?.[0] ?? '').trim();
  if (LINK.test(head)) return { kind: 'link', name: '' };
  if (SETTINGS.includes(head)) return { kind: 'setting', name: head };
  if (!/^[A-Za-z][\w-]*$/.test(head)) return { kind: 'other', name: '' };
  return { kind: text.endsWith('{') ? 'group' : 'node', name: head };
}

function readLines(source: string): readonly SourceLine[] {
  const open: string[] = [];
  let start: number = 0;
  return source.split('\n').map((text: string): SourceLine => {
    const code: string = text
      .replace(/"(?:[^"\\]|\\.)*"/g, (quoted: string): string => '_'.repeat(quoted.length))
      .replace(/(?:^|\s)#.*$/, '')
      .trimEnd();
    const read: Pick<SourceLine, 'kind' | 'name'> = text.trim()
      ? classify(code)
      : { kind: 'blank', name: '' };
    if (read.kind === 'close') open.pop();
    const line: SourceLine = {
      ...read,
      code,
      start,
      end: start + text.length,
      around: [...open],
    };
    if (read.kind === 'group') open.push(read.name);
    start = line.end + 1;
    return line;
  });
}

function lineAt(lines: readonly SourceLine[], caret: number): SourceLine {
  const line: SourceLine | undefined =
    lines.find(({ end }: SourceLine): boolean => caret <= end) ?? lines.at(-1);
  return line ?? { kind: 'blank', name: '', code: '', start: 0, end: 0, around: [] };
}

/** Path of an element or a group from the root, which every line of the source understands. */
function pathOf({ around, name }: SourceLine): string {
  return [...around, name].join('.');
}

/** A name that nothing bears yet, with the number that also tells its text from the first ones. */
function free(
  lines: readonly SourceLine[],
  [base, label]: readonly [name: string, label: string],
): readonly [name: string, label: string] {
  const taken: ReadonlySet<string> = new Set<string>(
    lines.map(({ name }: SourceLine): string => name),
  );
  if (!taken.has(base)) return [base, label];
  let count: number = 2;
  while (taken.has(`${base}${count}`)) count += 1;
  return [`${base}${count}`, `${label} ${count}`];
}

/**
 * Writes rows in place of a blank line, or under the line of the caret, inside the group that it opens. The words selected
 * are those of the first row from `at`.
 */
function write(line: SourceLine, rows: readonly string[], at: number, words: string): SourceEdit {
  const indent: string = '  '.repeat(line.around.length + (line.kind === 'group' ? 1 : 0));
  const body: string = rows.map((row: string): string => indent + row).join('\n');
  const blank: boolean = line.kind === 'blank';
  const from: number = blank ? line.start : line.end;
  const start: number = from + (blank ? 0 : 1) + indent.length + at;
  return {
    from,
    to: line.end,
    text: blank ? body : `\n${body}`,
    select: [start, start + words.length],
  };
}

/** End of the outermost group that holds or opens at a line, where a link reads best; the line itself elsewhere. */
function outside(lines: readonly SourceLine[], line: SourceLine): SourceLine {
  if (line.around.length === 0 && line.kind !== 'group') return line;
  return (
    lines.find(
      ({ around, kind, start }: SourceLine): boolean =>
        kind === 'close' && around.length === 0 && start > line.start,
    ) ?? line
  );
}

/** Ends of the link that the author most likely wants next: the element of the caret first, with one it is not linked to. */
function nextLink(
  lines: readonly SourceLine[],
  line: SourceLine,
): readonly [from: string, to: string] | null {
  const nodes: readonly SourceLine[] = lines.filter(
    ({ kind }: SourceLine): boolean => kind === 'node',
  );
  const paths: readonly string[] = nodes.map(pathOf);
  const linked: readonly (readonly string[])[] = lines
    .filter(({ kind }: SourceLine): boolean => kind === 'link')
    .map(({ code }: SourceLine): readonly string[] =>
      (/^[^:{]*/.exec(code)?.[0] ?? '').split(LINK).map((end: string): string => end.trim()),
    );
  const own: number = nodes.indexOf(line);
  const around: readonly (readonly [string, string])[] = paths
    .slice(1)
    .map((to: string, index: number): readonly [string, string] => [paths[index] ?? '', to]);
  const pairs: readonly (readonly [string, string])[] = [
    // The element of the caret with the next ones, then the previous ones, then the neighbours from the end.
    ...[...paths.slice(own + 1), ...paths.slice(0, Math.max(own, 0)).reverse()]
      .filter((): boolean => own >= 0)
      .map((to: string): readonly [string, string] => [paths[own] ?? '', to]),
    ...[...around].reverse(),
  ];
  return (
    pairs.find(
      ([from, to]: readonly [string, string]): boolean =>
        !linked.some(
          (ends: readonly string[]): boolean => ends.includes(from) && ends.includes(to),
        ),
    ) ??
    pairs[0] ??
    null
  );
}

/**
 * Function insertArchitecturePiece
 *
 * @description
 * Writes a new element or group under the caret, inside the group that holds it and under a name that is free, or a new link
 * under the caret but out of the groups, with the words to change selected.
 *
 * @param {string} source - Architecture source, broken or not.
 * @param {number} caret - Offset of the caret.
 * @param {ArchitecturePiece} piece - Piece to write.
 * @param {SiteLocale} locale - Language of the article.
 *
 * @returns {SourceEdit | null} Change, or `null` for a link while fewer than two elements exist.
 */
export function insertArchitecturePiece(
  source: string,
  caret: number,
  piece: ArchitecturePiece,
  locale: SiteLocale,
): SourceEdit | null {
  const lines: readonly SourceLine[] = readLines(source);
  const line: SourceLine = lineAt(lines, caret);
  if (piece === 'link') {
    const ends: readonly [from: string, to: string] | null = nextLink(lines, line);
    return (
      ends && write(outside(lines, line), [`${ends[0]} -> ${ends[1]}`], ends[0].length + 4, ends[1])
    );
  }
  const [name, label]: readonly [string, string] = free(lines, PIECES[locale][piece]);
  const row: string = `${name}: ${label}${ENDINGS[piece]}`;
  // A group without an element is an error.
  const inside: readonly string[] =
    piece === 'group' ? [`  ${free(lines, PIECES[locale].node).join(': ')}`, '}'] : [];
  return write(line, [row, ...inside], name.length + 2, label);
}

/**
 * Function setArchitectureIcon
 *
 * @description
 * Gives a logo to the element or the group of the caret, in place of its own; anywhere else, writes a new element that bears
 * its name.
 *
 * @param {string} source - Architecture source, broken or not.
 * @param {number} caret - Offset of the caret.
 * @param {string} icon - Key of a technology or name of a generic icon.
 * @param {string} label - Its display name.
 *
 * @returns {SourceEdit} Change.
 */
export function setArchitectureIcon(
  source: string,
  caret: number,
  icon: string,
  label: string,
): SourceEdit {
  const lines: readonly SourceLine[] = readLines(source);
  const line: SourceLine = lineAt(lines, caret);
  const replace = (target: SourceLine, pattern: RegExp): SourceEdit | null => {
    const match: RegExpExecArray | null = pattern.exec(target.code);
    if (!match) return null;
    const start: number = target.start + match.index;
    const from: number = start + (match[1] ?? '').length;
    return {
      from,
      to: start + match[0].length,
      text: icon,
      select: [from + icon.length, from + icon.length],
    };
  };
  const insert = (at: number, text: string): SourceEdit => ({
    from: line.start + at,
    to: line.start + at,
    text,
    select: [line.start + at + text.length, line.start + at + text.length],
  });
  if (line.kind === 'node') {
    const own: SourceEdit | null = replace(line, NODE_ICON);
    if (own) return own;
    const precisions: RegExpExecArray | null = /\{([^{}]*)\}$/.exec(line.code);
    return precisions
      ? insert(precisions.index + 1, `icon: ${icon}${precisions[1]?.trim() ? '; ' : ''}`)
      : insert(line.code.length, ` {icon: ${icon}}`);
  }
  if (line.kind === 'group' || (line.kind === 'setting' && line.around.length > 0)) {
    const group: string = line.kind === 'group' ? pathOf(line) : line.around.join('.');
    const own: SourceLine | undefined = lines.find(
      ({ around, kind, name }: SourceLine): boolean =>
        kind === 'setting' && name === 'icon' && around.join('.') === group,
    );
    return (own && replace(own, GROUP_ICON)) ?? write(line, [`icon: ${icon}`], 6, icon);
  }
  const [name, text]: readonly [string, string] = free(lines, [
    /^[a-z]/.test(icon) ? icon : `logo-${icon}`,
    label,
  ]);
  return write(line, [`${name}: ${text} {icon: ${icon}}`], name.length + 2, text);
}

/**
 * Function architectureIconTarget
 *
 * @description
 * Names what `setArchitectureIcon` gives a logo to.
 *
 * @param {string} source - Architecture source, broken or not.
 * @param {number} caret - Offset of the caret.
 *
 * @returns {string | null} Name of the element or of the group of the caret, `null` when a new element is written.
 */
export function architectureIconTarget(source: string, caret: number): string | null {
  const line: SourceLine = lineAt(readLines(source), caret);
  if (line.kind === 'node' || line.kind === 'group') return line.name;
  return line.kind === 'setting' ? (line.around.at(-1) ?? null) : null;
}

/**
 * Function describeArchitecture
 *
 * @description
 * Opens the line of the description, under the one of the direction, with the caret where its sentence goes.
 *
 * @param {string} source - Architecture source.
 *
 * @returns {SourceEdit} Change, which only moves the caret when the line exists.
 */
export function describeArchitecture(source: string): SourceEdit {
  const setting = (key: string): SourceLine | undefined =>
    readLines(source).find(
      ({ around, kind, name }: SourceLine): boolean =>
        kind === 'setting' && name === key && around.length === 0,
    );
  const own: SourceLine | undefined = setting('description');
  if (own) return { from: own.end, to: own.end, text: '', select: [own.end, own.end] };
  const direction: SourceLine | undefined = setting('direction');
  const from: number = direction?.end ?? 0;
  const caret: number = from + 'description: '.length + (direction ? 1 : 0);
  return {
    from,
    to: from,
    text: direction ? '\ndescription: ' : 'description: \n',
    select: [caret, caret],
  };
}

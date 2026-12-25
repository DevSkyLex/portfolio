/**
 * Constant ARCHITECTURE_LIMITS
 *
 * @description
 * Bounds of one architecture diagram (D40 architecture revision): they keep it readable and its layout
 * fast. `depth` counts nested groups and `errors` the errors reported at once. The list mirrors
 * `ARCHITECTURE_LIMITS` of the content contracts; change both together (the architecture layout
 * presenter spec compares them).
 */
export const ARCHITECTURE_LIMITS = {
  source: 10_000,
  nodes: 40,
  links: 60,
  depth: 3,
  label: 40,
  note: 40,
  linkLabel: 30,
  description: 300,
  icon: 80,
  errors: 20,
} as const;

/**
 * Constant ARCHITECTURE_ERROR_CODES
 *
 * @description
 * Stable codes of the errors of a diagram source, mirrored by the content contracts like
 * `ARCHITECTURE_LIMITS`. What `name`, `value` and `max` hold for each one is told by
 * `ArchitectureError`.
 */
export const ARCHITECTURE_ERROR_CODES = [
  'source-too-long',
  'empty',
  'unterminated-string',
  'unexpected-character',
  'unclosed-attributes',
  'unclosed-group',
  'unexpected-close',
  'empty-group',
  'too-deep',
  'invalid-name',
  'duplicate-name',
  'unknown-name',
  'missing-label',
  'too-long',
  'unknown-attribute',
  'duplicate-attribute',
  'invalid-value',
  'invalid-link',
  'self-link',
  'too-many-nodes',
  'too-many-links',
] as const;

/**
 * Type ArchitectureErrorCode
 * @type ArchitectureErrorCode
 *
 * @description
 * One of `ARCHITECTURE_ERROR_CODES`.
 */
export type ArchitectureErrorCode = (typeof ARCHITECTURE_ERROR_CODES)[number];

/**
 * Interface ArchitectureError
 * @interface ArchitectureError
 *
 * @description
 * Error of a diagram source with its 1-based line. `name` is the name, path or attribute at fault,
 * `value` the text that was refused (both cut at 80 characters) and `max` the limit that was passed.
 */
export interface ArchitectureError {
  // #region Properties
  readonly line: number;
  readonly code: ArchitectureErrorCode;
  readonly name?: string;
  readonly value?: string;
  readonly max?: number;
  // #endregion
}

/**
 * Type ArchitectureDirection
 * @type ArchitectureDirection
 *
 * @description
 * Reading direction of a diagram.
 */
export type ArchitectureDirection = 'right' | 'down';

/**
 * Type ArchitectureShape
 * @type ArchitectureShape
 *
 * @description
 * Drawing of a node: a plain card, a data store or a person.
 */
export type ArchitectureShape = 'card' | 'store' | 'person';

/**
 * Type ArchitectureLinkStyle
 * @type ArchitectureLinkStyle
 *
 * @description
 * Stroke of a link.
 */
export type ArchitectureLinkStyle = 'solid' | 'dashed';

/**
 * Type ArchitectureLinkEnds
 * @type ArchitectureLinkEnds
 *
 * @description
 * End of a link holding an arrow head, in the order the link is written: `->`, `<-`, `<->` and `--`.
 */
export type ArchitectureLinkEnds = 'second' | 'first' | 'both' | 'none';

/**
 * Interface ArchitectureGroup
 * @interface ArchitectureGroup
 *
 * @description
 * Group of a diagram: its full dotted path and the path of the group holding it, `null` at the root.
 */
export interface ArchitectureGroup {
  // #region Properties
  readonly path: string;
  readonly parent: string | null;
  readonly label: string;
  readonly icon: string | null;
  // #endregion
}

/**
 * Interface ArchitectureNode
 * @interface ArchitectureNode
 *
 * @description
 * Node of a diagram, placed like a group.
 */
export interface ArchitectureNode extends ArchitectureGroup {
  // #region Properties
  readonly note: string | null;
  readonly shape: ArchitectureShape;
  // #endregion
}

/**
 * Interface ArchitectureLink
 * @interface ArchitectureLink
 *
 * @description
 * Link between two nodes or groups, by full path and in the order it is written.
 */
export interface ArchitectureLink {
  // #region Properties
  readonly first: string;
  readonly second: string;
  readonly ends: ArchitectureLinkEnds;
  readonly label: string | null;
  readonly style: ArchitectureLinkStyle;
  // #endregion
}

/**
 * Interface ArchitectureDiagram
 * @interface ArchitectureDiagram
 *
 * @description
 * Valid diagram, elements in source order, a group before what it holds. `description` is empty when
 * the source has none: a draft may lack it, a publication may not.
 */
export interface ArchitectureDiagram {
  // #region Properties
  readonly direction: ArchitectureDirection;
  readonly description: string;
  readonly groups: readonly ArchitectureGroup[];
  readonly nodes: readonly ArchitectureNode[];
  readonly links: readonly ArchitectureLink[];
  // #endregion
}

/**
 * Type ArchitectureParse
 * @type ArchitectureParse
 *
 * @description
 * Result of `parseArchitecture`: the diagram, or its errors in line order.
 */
export type ArchitectureParse =
  | { readonly ok: true; readonly diagram: ArchitectureDiagram }
  | { readonly ok: false; readonly errors: readonly ArchitectureError[] };

/** What an error says besides its line and code. */
type ErrorDetails = Pick<ArchitectureError, 'name' | 'value' | 'max'>;

/** Attribute names, which name neither a node nor a group. */
type AttributeName = 'direction' | 'description' | 'icon' | 'note' | 'shape' | 'style';

/** Attributes read from one statement or one group. */
type Attributes = Partial<Record<AttributeName, string>>;

/** Open group, or the root: its own names and what was read of it so far. */
interface Scope {
  readonly path: string | null;
  readonly line: number;
  readonly parent: Scope | null;
  readonly depth: number;
  readonly label: string;
  readonly errorsBefore: number;
  readonly names: Set<string>;
  readonly attributes: Attributes;
}

/** Statement cut at its first brace: `block` is `open` when the brace ends the line. */
interface Statement {
  readonly head: string;
  readonly value: string | null;
  readonly block:
    | { readonly open: true }
    | { readonly open: false; readonly text: string; readonly masked: string }
    | null;
}

/** Link whose ends are looked up once every name is known. */
interface PendingLink extends Omit<ArchitectureLink, 'ends'> {
  readonly line: number;
  readonly scope: Scope;
  readonly ends: ArchitectureLinkEnds;
}

const ATTRIBUTES: ReadonlySet<string> = new Set<AttributeName>([
  'direction',
  'description',
  'icon',
  'note',
  'shape',
  'style',
]);

/** Accepted values of the closed attributes; the first one is the default. */
const CHOICES = {
  direction: ['right', 'down'],
  shape: ['card', 'store', 'person'],
  style: ['solid', 'dashed'],
} as const satisfies Partial<Record<AttributeName, readonly string[]>>;

const NAME: RegExp = /^[A-Za-z][A-Za-z0-9_-]{0,39}$/;

/** Technology key of the catalogue, or generic icon name (`browser`, `server`…). */
const ICON: RegExp = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const OPERATOR: RegExp = /<->|<-|->|--/;

const LINK_ENDS: Readonly<Record<string, ArchitectureLinkEnds>> = {
  '->': 'second',
  '<-': 'first',
  '<->': 'both',
  '--': 'none',
};

const DESCRIPTION: RegExp = /^\s*description\s*:/;

const QUOTED: RegExp = /^"(?:[^"\\]|\\["\\])*"$/;

/** Stands for each character of a quoted text, so that no separator is found inside it. */
const MASK: string = '\u0001';

/**
 * Function mask
 *
 * @description
 * Hides the quoted texts of a line, quotes included, without moving the other characters.
 *
 * @param {string} line - Source text.
 * @returns {string | null} Masked text of the same length, `null` when a quote is left open.
 */
function mask(line: string): string | null {
  let masked: string = '';
  let quoted: boolean = false;
  for (let index: number = 0; index < line.length; index++) {
    const character: string = line.charAt(index);
    if (quoted && character === '\\' && index + 1 < line.length) {
      masked += MASK + MASK;
      index++;
      continue;
    }
    masked += quoted || character === '"' ? MASK : character;
    if (character === '"') quoted = !quoted;
    // The rest of the line is a comment: a quote in it opens nothing.
    else if (!quoted && character === '#' && (index === 0 || /\s/.test(line.charAt(index - 1)))) {
      return masked + line.slice(index + 1);
    }
  }
  return quoted ? null : masked;
}

/**
 * Class ArchitectureParser
 * @class ArchitectureParser
 *
 * @description
 * State of one reading. A refused statement still declares its name and opens its group, so that one
 * mistake is not reported again by every line that depends on it.
 */
class ArchitectureParser {
  // #region Properties
  private readonly errors: ArchitectureError[] = [];
  private readonly groups: Scope[] = [];
  private readonly nodes: ArchitectureNode[] = [];
  private readonly links: PendingLink[] = [];

  /** Every declared path. */
  private readonly paths: Set<string> = new Set<string>();

  private readonly root: Scope = {
    path: null,
    line: 1,
    parent: null,
    depth: 0,
    label: '',
    errorsBefore: 0,
    names: new Set<string>(),
    attributes: {},
  };

  private scope: Scope = this.root;

  /** Braces opened by a statement that opens no group; their lines are not read. */
  private skipped: number = 0;

  private line: number = 0;
  // #endregion

  // #region Methods
  /** Reads the whole source. */
  public parse(source: string): ArchitectureParse {
    const lines: readonly string[] = source.split(/\r\n|\r|\n/);
    for (const [index, text] of lines.entries()) {
      this.line = index + 1;
      this.readLine(text);
    }
    for (let scope: Scope = this.scope; scope.parent !== null; scope = scope.parent) {
      this.fail('unclosed-group', { name: scope.path ?? '' }, scope.line);
    }
    const links: readonly ArchitectureLink[] = this.resolveLinks();
    if (this.errors.length === 0 && this.nodes.length === 0) this.fail('empty', {}, 1);
    if (this.errors.length > 0) {
      return {
        ok: false,
        errors: [...this.errors]
          .sort(
            (left: ArchitectureError, right: ArchitectureError): number => left.line - right.line,
          )
          .slice(0, ARCHITECTURE_LIMITS.errors),
      };
    }
    const { direction, description }: Attributes = this.root.attributes;
    return {
      ok: true,
      diagram: {
        direction: direction === 'down' ? 'down' : 'right',
        description: description ?? '',
        groups: this.groups.map((group: Scope): ArchitectureGroup => ({
          path: group.path ?? '',
          parent: group.parent?.path ?? null,
          label: group.label,
          icon: group.attributes.icon ?? null,
        })),
        nodes: this.nodes,
        links,
      },
    };
  }

  /** Records an error, on the current line unless told otherwise. */
  private fail(
    code: ArchitectureErrorCode,
    { name, value, max }: ErrorDetails = {},
    line: number = this.line,
  ): void {
    this.errors.push({
      line,
      code,
      ...(name === undefined ? {} : { name: name.slice(0, 80) }),
      ...(value === undefined ? {} : { value: value.slice(0, 80) }),
      ...(max === undefined ? {} : { max }),
    });
  }

  /** Reads one line: a closing brace, an attribute of the scope, a link, a node or a group. */
  private readLine(line: string): void {
    if (this.skipped === 0 && this.scope === this.root && DESCRIPTION.test(line)) {
      this.readDescription(line.replace(DESCRIPTION, ''));
      return;
    }
    const masked: string | null = mask(line);
    if (masked === null) {
      if (this.skipped === 0) {
        this.fail('unterminated-string');
        this.declare(line.slice(0, line.indexOf(':')).trim());
      }
      return;
    }
    const comment: number = masked.search(/(?<=^|\s)#/);
    const end: number = comment < 0 ? line.length : comment;
    const visible: string = masked.slice(0, end).trimEnd();
    if (visible.trim() === '') return;
    if (this.skipped > 0) {
      if (visible.endsWith('{')) this.skipped++;
      else if (visible.trim() === '}') this.skipped--;
      return;
    }
    if (visible.trim() === '}') {
      this.closeGroup();
      return;
    }
    const statement: Statement = this.cut(line.slice(0, end), visible);
    if (OPERATOR.test(statement.head)) this.readLink(statement);
    else if (ATTRIBUTES.has(statement.head)) this.readScopeAttribute(statement);
    else this.readElement(statement);
  }

  /** Cuts a statement into its head, the text after the first colon and its block, dropped when refused. */
  private cut(text: string, masked: string): Statement {
    const brace: number = masked.indexOf('{');
    const header: number = brace < 0 ? masked.length : brace;
    const colon: number = masked.slice(0, header).indexOf(':');
    const head: string = text.slice(0, colon < 0 ? header : colon).trim();
    const value: string | null = colon < 0 ? null : text.slice(colon + 1, header).trim();
    if (brace < 0) return { head, value, block: null };
    if (masked.slice(brace + 1).trim() === '') return { head, value, block: { open: true } };
    const close: number = masked.indexOf('}', brace);
    if (close < 0) {
      this.fail('unclosed-attributes', { name: head });
      return { head, value, block: null };
    }
    const after: string = text.slice(close + 1, masked.length).trim();
    if (after !== '') {
      this.fail('unexpected-character', { value: after });
      return { head, value, block: null };
    }
    return {
      head,
      value,
      block: {
        open: false,
        text: text.slice(brace + 1, close),
        masked: masked.slice(brace + 1, close),
      },
    };
  }

  /** Reads the description, whose unquoted text may hold any character but ` #`. */
  private readDescription(text: string): void {
    const trimmed: string = text.trim();
    let value: string;
    if (trimmed.startsWith('"')) {
      const quoted: RegExpExecArray | null = /^("(?:[^"\\]|\\.)*")\s*(?:(?<=\s)#.*)?$/.exec(
        trimmed,
      );
      if (quoted === null) {
        this.fail('unterminated-string');
        return;
      }
      const read: string | null = this.readText(quoted[1] as string);
      if (read === null) return;
      value = read;
    } else {
      value = trimmed.replace(/(?:^|\s)#.*$/, '').replace(/\s+/g, ' ');
    }
    this.assign(this.root.attributes, 'description', value);
  }

  /** Adds a valid name to the current scope and returns its path. */
  private declare(name: string): string {
    const path: string = this.scope.path === null ? name : `${this.scope.path}.${name}`;
    if (NAME.test(name)) {
      this.scope.names.add(name);
      this.paths.add(path);
    }
    return path;
  }

  /** Reads `name: Label`, which opens a group when its brace ends the line. */
  private readElement(statement: Statement): void {
    const { head: name, block }: Statement = statement;
    const named: boolean = NAME.test(name);
    if (!named) this.fail('invalid-name', { name });
    if (named && this.scope.names.has(name)) this.fail('duplicate-name', { name });
    const path: string = this.declare(name);
    const label: string | null = statement.value === null ? '' : this.readText(statement.value);
    if (label === '') {
      if (named) this.fail('missing-label', { name });
    } else if (label !== null) this.checkLength(name, label, ARCHITECTURE_LIMITS.label);
    if (block?.open) {
      this.openGroup(path, label ?? '');
      return;
    }
    const attributes: Attributes = this.readAttributes(block, ['icon', 'note', 'shape']);
    this.nodes.push({
      path,
      parent: this.scope.path,
      label: label ?? '',
      icon: attributes.icon ?? null,
      note: attributes.note ?? null,
      shape: (attributes.shape as ArchitectureShape | undefined) ?? CHOICES.shape[0],
    });
    if (this.nodes.length === ARCHITECTURE_LIMITS.nodes + 1) {
      this.fail('too-many-nodes', { max: ARCHITECTURE_LIMITS.nodes });
    }
  }

  /** Opens a group, whose icon is one of its own lines. */
  private openGroup(path: string, label: string): void {
    const depth: number = this.scope.depth + 1;
    if (depth === ARCHITECTURE_LIMITS.depth + 1) {
      this.fail('too-deep', { name: path, max: ARCHITECTURE_LIMITS.depth });
    }
    this.scope = {
      path,
      line: this.line,
      parent: this.scope,
      depth,
      label,
      errorsBefore: this.errors.length,
      names: new Set<string>(),
      attributes: {},
    };
    this.groups.push(this.scope);
  }

  /** Closes the current group; an empty one is an error unless its lines were already refused. */
  private closeGroup(): void {
    const { parent, names, errorsBefore, path, line }: Scope = this.scope;
    if (parent === null) {
      this.fail('unexpected-close');
      return;
    }
    if (names.size === 0 && this.errors.length === errorsBefore) {
      this.fail('empty-group', { name: path ?? '' }, line);
    }
    this.scope = parent;
  }

  /** Reads an attribute on its own line: `direction` at the root, `icon` in a group. */
  private readScopeAttribute({ head, value, block }: Statement): void {
    const allowed: AttributeName = this.scope === this.root ? 'direction' : 'icon';
    if (block !== null) {
      this.fail('unexpected-character', { value: '{' });
      if (block.open) this.skipped = 1;
      return;
    }
    if (head !== allowed) {
      this.fail('unknown-attribute', { name: head });
      return;
    }
    const text: string | null = this.readText(value ?? '');
    if (text !== null) this.assign(this.scope.attributes, allowed, text);
  }

  /** Reads the `a: b; c: d` attributes of a node or a link. */
  private readAttributes(block: Statement['block'], allowed: readonly AttributeName[]): Attributes {
    const attributes: Attributes = {};
    if (block === null || block.open) return attributes;
    let start: number = 0;
    for (const part of block.masked.split(';')) {
      const own: string = block.text.slice(start, start + part.length);
      start += part.length + 1;
      if (own.trim() === '') continue;
      const colon: number = part.indexOf(':');
      const name: string = own.slice(0, colon < 0 ? own.length : colon).trim();
      const attribute: AttributeName | undefined = allowed.find(
        (candidate: AttributeName): boolean => candidate === name,
      );
      if (attribute === undefined) {
        this.fail('unknown-attribute', { name });
        continue;
      }
      const value: string | null = this.readText(colon < 0 ? '' : own.slice(colon + 1));
      if (value !== null) this.assign(attributes, attribute, value);
    }
    return attributes;
  }

  /** Checks an attribute value and stores it. */
  private assign(attributes: Attributes, name: AttributeName, value: string): void {
    if (attributes[name] !== undefined) {
      this.fail('duplicate-attribute', { name });
      return;
    }
    if (name === 'note' || name === 'description') {
      // A blank description is a missing one, which only publication refuses.
      if (value === '' && name === 'note') this.fail('invalid-value', { name, value });
      else if (this.checkLength(name, value, ARCHITECTURE_LIMITS[name])) attributes[name] = value;
      return;
    }
    const valid: boolean =
      name === 'icon'
        ? ICON.test(value) && value.length <= ARCHITECTURE_LIMITS.icon
        : (CHOICES[name] as readonly string[]).includes(value);
    if (valid) attributes[name] = value;
    else this.fail('invalid-value', { name, value });
  }

  /** Reads `a -> b: label`, whose ends are looked up at the end of the source. */
  private readLink({ head, value, block }: Statement): void {
    if (block?.open) {
      this.fail('unexpected-character', { value: '{' });
      this.skipped = 1;
      return;
    }
    const operator: RegExpExecArray = OPERATOR.exec(head) as RegExpExecArray;
    const first: string = head.slice(0, operator.index).trim();
    const second: string = head.slice(operator.index + operator[0].length).trim();
    const label: string | null = this.readText(value ?? '');
    if (label !== null) this.checkLength(head, label, ARCHITECTURE_LIMITS.linkLabel);
    const { style }: Attributes = this.readAttributes(block, ['style']);
    if (first === '' || second === '' || OPERATOR.test(second)) {
      this.fail('invalid-link', { value: head });
      return;
    }
    this.links.push({
      line: this.line,
      scope: this.scope,
      first,
      second,
      ends: LINK_ENDS[operator[0]] as ArchitectureLinkEnds,
      label: label === '' ? null : label,
      style: (style as ArchitectureLinkStyle | undefined) ?? CHOICES.style[0],
    });
    if (this.links.length === ARCHITECTURE_LIMITS.links + 1) {
      this.fail('too-many-links', { max: ARCHITECTURE_LIMITS.links });
    }
  }

  /** Replaces the written ends of the links by full paths. */
  private resolveLinks(): readonly ArchitectureLink[] {
    return this.links.flatMap(
      ({ line, scope, first, second, ...link }: PendingLink): ArchitectureLink[] => {
        const [from, to]: (string | null)[] = [first, second].map((end: string): string | null =>
          this.resolve(end, scope, line),
        );
        if (from == null || to == null) return [];
        // A group already holds what is inside it: a link between them has no drawing.
        if (from === to || from.startsWith(`${to}.`) || to.startsWith(`${from}.`)) {
          this.fail('self-link', { name: second }, line);
          return [];
        }
        return [{ first: from, second: to, ...link }];
      },
    );
  }

  /** Looks a path up in the group of the link, then in each group around it. */
  private resolve(end: string, scope: Scope, line: number): string | null {
    if (!end.split('.').every((name: string): boolean => NAME.test(name))) {
      this.fail('invalid-name', { name: end }, line);
      return null;
    }
    for (let around: Scope | null = scope; around !== null; around = around.parent) {
      const path: string = around.path === null ? end : `${around.path}.${end}`;
      if (this.paths.has(path)) return path;
    }
    this.fail('unknown-name', { name: end }, line);
    return null;
  }

  /** Reads a label or a value: quoted text, or plain text without special character. */
  private readText(raw: string): string | null {
    const text: string = raw.trim();
    if (text.startsWith('"')) {
      if (QUOTED.test(text)) {
        return text
          .slice(1, -1)
          .replace(/\\(["\\])/g, '$1')
          .replace(/\s+/g, ' ')
          .trim();
      }
      this.fail('unexpected-character', { value: text });
      return null;
    }
    const special: string | undefined = /["{};\\]/.exec(text)?.[0];
    if (special !== undefined) {
      this.fail('unexpected-character', { value: special });
      return null;
    }
    return text.replace(/\s+/g, ' ');
  }

  /** Reports a text over its limit. */
  private checkLength(name: string, text: string, max: number): boolean {
    if (text.length <= max) return true;
    this.fail('too-long', { name, max });
    return false;
  }
  // #endregion
}

/**
 * Function parseArchitecture
 *
 * @description
 * Reads the source of an `architecture` code block, a small strict subset of D2: one statement per
 * line, `#` comments, nodes `name: Label {icon: …; note: …; shape: …}`, groups opened by a brace at the
 * end of the line, links `->`, `<-`, `<->` and `--` between declared names, `direction` and
 * `description` at the root. Everything else is an error, reported with its line; a missing description
 * is not one.
 *
 * @param {string} source - Text of the code block.
 * @returns {ArchitectureParse} Diagram, or its first `ARCHITECTURE_LIMITS.errors` errors.
 */
export function parseArchitecture(source: string): ArchitectureParse {
  if (source.length > ARCHITECTURE_LIMITS.source) {
    return {
      ok: false,
      errors: [{ line: 1, code: 'source-too-long', max: ARCHITECTURE_LIMITS.source }],
    };
  }
  return new ArchitectureParser().parse(source);
}

import {
  ARCHITECTURE_LIMITS,
  type ArchitectureDiagram,
  type ArchitectureError,
  type ArchitectureLink,
  type ArchitectureNode,
  type ArchitectureParse,
  parseArchitecture,
} from '@internal/content-domain/lib/values/architecture-diagram/architecture-diagram';

/**
 * Constant SITE
 *
 * @description
 * Diagram using every construct of the language.
 */
const SITE: string = `direction: down            # right (default) or down
description: Le navigateur passe par Nginx, qui répartit vers les services.

visitor: Navigateur {icon: browser; shape: person}
vps: VPS {
  icon: server
  nginx: Nginx {icon: nginx; note: CSP, cache}
  services: Services {
    api: Content {icon: nestjs; note: "NestJS; Node"}
  }
  db: PostgreSQL {icon: postgresql; shape: store}
  nginx -> services.api: /api
}
visitor -> vps.nginx: HTTPS
vps.services <-> vps.db: SQL {style: dashed}
vps.db <- visitor
vps.db -- vps.nginx {style: solid}
`;

/**
 * Function diagramOf
 *
 * @description
 * Parses a source expected to be valid.
 */
function diagramOf(source: string): ArchitectureDiagram {
  const parsed: ArchitectureParse = parseArchitecture(source);
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
  return parsed.diagram;
}

/**
 * Function errorsOf
 *
 * @description
 * Errors of a source, none when it is valid.
 */
function errorsOf(source: string): readonly ArchitectureError[] {
  const parsed: ArchitectureParse = parseArchitecture(source);
  return parsed.ok ? [] : parsed.errors;
}

/**
 * Function cards
 *
 * @description
 * Source of `count` unlinked nodes.
 */
function cards(count: number): string {
  return Array.from({ length: count }, (_: unknown, index: number): string => `n${index}: N`).join(
    '\n',
  );
}

describe('parseArchitecture', (): void => {
  it('reads every construct, with full paths and a group before what it holds', (): void => {
    expect(diagramOf(SITE)).toEqual({
      direction: 'down',
      description: 'Le navigateur passe par Nginx, qui répartit vers les services.',
      groups: [
        { path: 'vps', parent: null, label: 'VPS', icon: 'server' },
        { path: 'vps.services', parent: 'vps', label: 'Services', icon: null },
      ],
      nodes: [
        {
          path: 'visitor',
          parent: null,
          label: 'Navigateur',
          icon: 'browser',
          note: null,
          shape: 'person',
        },
        {
          path: 'vps.nginx',
          parent: 'vps',
          label: 'Nginx',
          icon: 'nginx',
          note: 'CSP, cache',
          shape: 'card',
        },
        {
          path: 'vps.services.api',
          parent: 'vps.services',
          label: 'Content',
          icon: 'nestjs',
          note: 'NestJS; Node',
          shape: 'card',
        },
        {
          path: 'vps.db',
          parent: 'vps',
          label: 'PostgreSQL',
          icon: 'postgresql',
          note: null,
          shape: 'store',
        },
      ],
      links: [
        {
          first: 'vps.nginx',
          second: 'vps.services.api',
          ends: 'second',
          label: '/api',
          style: 'solid',
        },
        { first: 'visitor', second: 'vps.nginx', ends: 'second', label: 'HTTPS', style: 'solid' },
        { first: 'vps.services', second: 'vps.db', ends: 'both', label: 'SQL', style: 'dashed' },
        { first: 'vps.db', second: 'visitor', ends: 'first', label: null, style: 'solid' },
        { first: 'vps.db', second: 'vps.nginx', ends: 'none', label: null, style: 'solid' },
      ],
    });
  });

  it('defaults to the right, without a description', (): void => {
    expect(diagramOf('a: A')).toMatchObject({ direction: 'right', description: '' });
    expect(diagramOf('description:\na: A').description).toBe('');
  });

  it('reads any line ending and collapses the spaces of a text', (): void => {
    expect(diagramOf('a:  Mon   site \r\nb: B\ra -> b').links).toHaveLength(1);
    expect(diagramOf('a:  Mon \t site ').nodes[0]?.label).toBe('Mon site');
  });

  it('keeps special characters inside quotes, with \\" and \\\\ as escapes', (): void => {
    const [node]: readonly ArchitectureNode[] = diagramOf(
      String.raw`a: "Cache {L1}; \"chaud\" # 1" {note: "C:\\data"} # fin "`,
    ).nodes;
    expect(node?.label).toBe('Cache {L1}; "chaud" # 1');
    expect(node?.note).toBe(String.raw`C:\data`);
  });

  it('starts a comment at a # after a space only, and keeps colons and arrows in a label', (): void => {
    expect(diagramOf('a: API C#: x -> y # note').nodes[0]?.label).toBe('API C#: x -> y');
    expect(diagramOf('  # rien\na: A').nodes).toHaveLength(1);
  });

  it('reads a description as free text, or as one quoted text', (): void => {
    expect(diagramOf('description: Un "proxy" {Nginx}; C# # note\na: A').description).toBe(
      'Un "proxy" {Nginx}; C#',
    );
    expect(diagramOf('description: "Vers # les services" # note\na: A').description).toBe(
      'Vers # les services',
    );
    expect(diagramOf('description: # note\na: A').description).toBe('');
  });

  it('reads links without spaces and names holding a hyphen', (): void => {
    const links: readonly ArchitectureLink[] = diagramOf(
      'web-app: A\ndb_1: B\nweb-app->db_1\nweb-app--db_1: SQL\nweb-app<->db_1:\nweb-app<-db_1',
    ).links;
    expect(links.map(({ ends }: ArchitectureLink): string => ends)).toEqual([
      'second',
      'none',
      'both',
      'first',
    ]);
    expect(links[1]?.label).toBe('SQL');
  });

  it('looks a name up in its group first, then in each group around it', (): void => {
    expect(
      diagramOf(
        [
          'db: Racine',
          'cache: Cache',
          'vps: VPS {',
          '  db: Locale',
          '  app: Application {',
          '    api: API',
          '    api -> db',
          '    api -> cache',
          '    api -> vps.db',
          '  }',
          '}',
        ].join('\n'),
      ).links.map(({ second }: ArchitectureLink): string => second),
    ).toEqual(['vps.db', 'cache', 'vps.db']);
  });

  it('lets a link come before the nodes it joins', (): void => {
    expect(diagramOf('a -> b\na: A\nb: B').links).toHaveLength(1);
  });

  it.each<[string, string, readonly ArchitectureError[]]>([
    ['nothing', '', [{ line: 1, code: 'empty' }]],
    ['comments only', '# rien\n\n', [{ line: 1, code: 'empty' }]],
    ['settings only', 'direction: down', [{ line: 1, code: 'empty' }]],
    ['an open quote', 'a: "A', [{ line: 1, code: 'unterminated-string' }]],
    [
      'an open quote in the description',
      'description: "A\na: A',
      [{ line: 1, code: 'unterminated-string' }],
    ],
    [
      'an unknown escape',
      String.raw`a: "A\nB"`,
      [{ line: 1, code: 'unexpected-character', value: String.raw`"A\nB"` }],
    ],
    [
      'an unknown escape in the description',
      String.raw`description: "A\nB"` + '\na: A',
      [{ line: 1, code: 'unexpected-character', value: String.raw`"A\nB"` }],
    ],
    [
      'two statements on a line',
      'a: A; b: B',
      [{ line: 1, code: 'unexpected-character', value: ';' }],
    ],
    ['a backslash', String.raw`a: A\B`, [{ line: 1, code: 'unexpected-character', value: '\\' }]],
    ['a quote inside a text', 'a: le "A"', [{ line: 1, code: 'unexpected-character', value: '"' }]],
    [
      'a text after the attributes',
      'a: A {icon: nginx} B',
      [{ line: 1, code: 'unexpected-character', value: 'B' }],
    ],
    [
      'attributes left open',
      'a: A {icon: x',
      [{ line: 1, code: 'unclosed-attributes', name: 'a' }],
    ],
    [
      'a group left open',
      'a: A {\n  b: B\n  c: C {\n    d: D',
      [
        { line: 1, code: 'unclosed-group', name: 'a' },
        { line: 3, code: 'unclosed-group', name: 'a.c' },
      ],
    ],
    ['a brace too many', 'a: A\n}', [{ line: 2, code: 'unexpected-close' }]],
    ['an empty group', 'a: A {\n  icon: x\n}', [{ line: 1, code: 'empty-group', name: 'a' }]],
    ['a name with a dot', 'a.b: B', [{ line: 1, code: 'invalid-name', name: 'a.b' }]],
    ['a name starting with a digit', '1a: A', [{ line: 1, code: 'invalid-name', name: '1a' }]],
    ['no name', ': A', [{ line: 1, code: 'invalid-name', name: '' }]],
    [
      'a plain sentence',
      'bonjour à tous',
      [{ line: 1, code: 'invalid-name', name: 'bonjour à tous' }],
    ],
    [
      'a name used twice in a group',
      'a: A\na: B\ng: G {\n  a: C\n}',
      [{ line: 2, code: 'duplicate-name', name: 'a' }],
    ],
    ['a node without label', 'a', [{ line: 1, code: 'missing-label', name: 'a' }]],
    [
      'attributes without label',
      'a: {icon: nginx}',
      [{ line: 1, code: 'missing-label', name: 'a' }],
    ],
    ['an empty quoted label', 'a: " "', [{ line: 1, code: 'missing-label', name: 'a' }]],
    ['an undeclared end', 'a: A\na -> g.b\n', [{ line: 2, code: 'unknown-name', name: 'g.b' }]],
    ['an end that is no name', 'a: A\na --> a', [{ line: 2, code: 'invalid-name', name: '> a' }]],
    ['a missing end', 'a: A\na ->', [{ line: 2, code: 'invalid-link', value: 'a ->' }]],
    [
      'a chain of links',
      'a: A\nb: B\na -> b -> a',
      [{ line: 3, code: 'invalid-link', value: 'a -> b -> a' }],
    ],
    ['a link to itself', 'a: A\na -> a', [{ line: 2, code: 'self-link', name: 'a' }]],
    [
      'a link between a group and what it holds',
      'g: G {\n  a: A\n  a -> g\n}\ng -> g.a',
      [
        { line: 3, code: 'self-link', name: 'g' },
        { line: 5, code: 'self-link', name: 'g.a' },
      ],
    ],
    [
      'a link with a block',
      'a: A\nb: B\na -> b: X {\n  style: dashed\n  x: {\n  "\n  }\n}\nc',
      [
        { line: 3, code: 'unexpected-character', value: '{' },
        { line: 9, code: 'missing-label', name: 'c' },
      ],
    ],
    [
      'an attribute with a block',
      'direction: down {\n}\nicon: {a: b}',
      [
        { line: 1, code: 'unexpected-character', value: '{' },
        { line: 3, code: 'unexpected-character', value: '{' },
      ],
    ],
    [
      'attributes out of place',
      'icon: nginx\ng: G {\n  direction: down\n  note: N\n  description: D\n}',
      [
        { line: 1, code: 'unknown-attribute', name: 'icon' },
        { line: 3, code: 'unknown-attribute', name: 'direction' },
        { line: 4, code: 'unknown-attribute', name: 'note' },
        { line: 5, code: 'unknown-attribute', name: 'description' },
      ],
    ],
    [
      'unknown attributes',
      'a: A {color: red; shape}\nb: B\na -> b {icon: x}',
      [
        { line: 1, code: 'unknown-attribute', name: 'color' },
        { line: 1, code: 'invalid-value', name: 'shape', value: '' },
        { line: 3, code: 'unknown-attribute', name: 'icon' },
      ],
    ],
    [
      'attributes given twice',
      'direction: down\ndirection: right\ndescription: D\ndescription: D\na: A {note: x; note: y}',
      [
        { line: 2, code: 'duplicate-attribute', name: 'direction' },
        { line: 4, code: 'duplicate-attribute', name: 'description' },
        { line: 5, code: 'duplicate-attribute', name: 'note' },
      ],
    ],
    [
      'values out of their list',
      'direction: left\na: A {shape: cylinder; icon: Node JS; note:}\nb: B\na -> b: {style: thick}',
      [
        { line: 1, code: 'invalid-value', name: 'direction', value: 'left' },
        { line: 2, code: 'invalid-value', name: 'shape', value: 'cylinder' },
        { line: 2, code: 'invalid-value', name: 'icon', value: 'Node JS' },
        { line: 2, code: 'invalid-value', name: 'note', value: '' },
        { line: 4, code: 'invalid-value', name: 'style', value: 'thick' },
      ],
    ],
    [
      'attribute values with a special character',
      'direction: "a" b\na: A {note: x"y"}',
      [
        { line: 1, code: 'unexpected-character', value: '"a" b' },
        { line: 2, code: 'unexpected-character', value: '"' },
      ],
    ],
  ])('refuses %s', (_label: string, source: string, errors: readonly ArchitectureError[]): void => {
    expect(errorsOf(source)).toEqual(errors);
  });

  it.each([
    ['a refused value', 'a: A {shape: disk}'],
    ['attributes left open', 'a: A {icon: nginx'],
    ['a text after the attributes', 'a: A {icon: nginx} B'],
    ['an open quote', 'a: "A'],
  ])('declares the name of a node with %s: its links report nothing more', (_label, node): void => {
    expect(errorsOf(`${node}\nb: B\na -> b`).map(({ line }) => line)).toEqual([1]);
  });

  it('accepts each limit and refuses one more', (): void => {
    const links = (count: number): string =>
      ['a: A', 'b: B', ...Array.from({ length: count }, (): string => 'a -> b')].join('\n');
    const nested = (depth: number): string =>
      [
        ...Array.from({ length: depth }, (_: unknown, index: number): string => `g${index}: G {`),
        'a: A',
        ...Array.from({ length: depth }, (): string => '}'),
      ].join('\n');
    const x = (length: number): string => 'x'.repeat(length);
    const cases: readonly [(size: number) => string, number, Partial<ArchitectureError>][] = [
      [cards, ARCHITECTURE_LIMITS.nodes, { line: 41, code: 'too-many-nodes', max: 40 }],
      [links, ARCHITECTURE_LIMITS.links, { line: 63, code: 'too-many-links', max: 60 }],
      [
        nested,
        ARCHITECTURE_LIMITS.depth,
        { line: 4, code: 'too-deep', name: 'g0.g1.g2.g3', max: 3 },
      ],
      [
        (size: number): string => `a: ${x(size)}`,
        40,
        { line: 1, code: 'too-long', name: 'a', max: 40 },
      ],
      [
        (size: number): string => `a: A {note: ${x(size)}}`,
        40,
        { code: 'too-long', name: 'note', max: 40 },
      ],
      [
        (size: number): string => `a: A\nb: B\na -> b: ${x(size)}`,
        30,
        { line: 3, code: 'too-long', name: 'a -> b', max: 30 },
      ],
      [
        (size: number): string => `description: ${x(size)}\na: A`,
        300,
        { line: 1, code: 'too-long', name: 'description', max: 300 },
      ],
      [
        (size: number): string => `${x(size)}: A`,
        40,
        { line: 1, code: 'invalid-name', name: x(41) },
      ],
      [
        (size: number): string => `a: A {icon: ${x(size)}}`,
        80,
        { code: 'invalid-value', name: 'icon' },
      ],
      [
        (size: number): string => `a: A #${x(size - 6)}`,
        ARCHITECTURE_LIMITS.source,
        { line: 1, code: 'source-too-long', max: 10_000 },
      ],
    ];
    for (const [source, limit, error] of cases) {
      expect(errorsOf(source(limit))).toEqual([]);
      const errors: readonly ArchitectureError[] = errorsOf(source(limit + 1));
      expect(errors).toHaveLength(1);
      expect(errors[0]).toMatchObject(error);
    }
  });

  it('reports a passed count once, and the first twenty errors in line order', (): void => {
    expect(errorsOf(cards(60))).toHaveLength(1);
    const errors: readonly ArchitectureError[] = errorsOf(
      ['z -> a', ...Array.from({ length: 30 }, (): string => '?')].join('\n'),
    );
    expect(errors).toHaveLength(ARCHITECTURE_LIMITS.errors);
    expect(errors.slice(0, 3)).toEqual([
      { line: 1, code: 'unknown-name', name: 'z' },
      { line: 1, code: 'unknown-name', name: 'a' },
      { line: 2, code: 'invalid-name', name: '?' },
    ]);
  });

  it('cuts the text an error quotes', (): void => {
    expect(errorsOf('?'.repeat(200))[0]?.name).toHaveLength(80);
  });

  it('reads a source of the largest size quickly, whatever it holds', (): void => {
    const started: number = performance.now();
    for (const pattern of ['#', '"', '\\', ' ', '{', 'a#', '<-', '" #', '-', 'a: "']) {
      parseArchitecture(pattern.repeat(ARCHITECTURE_LIMITS.source / pattern.length));
      parseArchitecture(`description: ${pattern.repeat(9_900 / pattern.length)}`);
    }
    expect(performance.now() - started).toBeLessThan(2_000);
  });
});

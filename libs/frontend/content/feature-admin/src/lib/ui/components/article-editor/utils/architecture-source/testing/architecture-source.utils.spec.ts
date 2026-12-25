import { describe, expect, it } from 'vitest';
import type { SourceEdit } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/source-edit.interface';
import {
  architectureIconTarget,
  describeArchitecture,
  insertArchitecturePiece,
  setArchitectureIcon,
} from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/architecture-source/architecture-source.utils';

const SOURCE: string = `direction: right

site: Site {icon: angular}
vps: Serveur {
  icon: server
  api: "Mon API {v2} #1"
  base: Base {shape: store}
}

site -> vps.api: HTTPS`;

/** Text after a change, with what it selects between bars. */
function applied(source: string, edit: SourceEdit | null): string {
  if (!edit) return 'none';
  const text: string = source.slice(0, edit.from) + edit.text + source.slice(edit.to);
  const [from, to]: readonly [number, number] = edit.select;
  return `${text.slice(0, from)}|${text.slice(from, to)}|${text.slice(to)}`;
}

const at = (words: string): number => SOURCE.indexOf(words) + words.length;

describe('insertArchitecturePiece', (): void => {
  it('writes an element under the line of the caret, with its text selected', (): void => {
    expect(
      applied(SOURCE, insertArchitecturePiece(SOURCE, at('site: Si'), 'node', 'fr')),
    ).toContain('site: Site {icon: angular}\nelement: |Élément|\nvps: Serveur {');
  });

  it('writes inside the group that holds the caret or that its line opens', (): void => {
    expect(applied(SOURCE, insertArchitecturePiece(SOURCE, at('vps: S'), 'store', 'fr'))).toContain(
      'vps: Serveur {\n  base2: |Base de données 2| {icon: database; shape: store}\n  icon: server',
    );
    expect(
      applied(SOURCE, insertArchitecturePiece(SOURCE, at('base: B'), 'person', 'en')),
    ).toContain('{shape: store}\n  person: |Person| {icon: user; shape: person}\n}');
    expect(
      applied(SOURCE, insertArchitecturePiece(SOURCE, at('store}\n}'), 'node', 'en')),
    ).toContain('\n}\nelement: |Element|\n\nsite ->');
  });

  it('takes the place of a blank line and gives a group its first element', (): void => {
    expect(
      applied(SOURCE, insertArchitecturePiece(SOURCE, at('right\n'), 'group', 'fr')),
    ).toContain('direction: right\ngroupe: |Groupe| {\n  element: Élément\n}\nsite: Site');
    expect(applied('', insertArchitecturePiece('', 0, 'node', 'fr'))).toBe('element: |Élément|');
  });

  it('links the element of the caret to the next one that it does not reach yet, out of its group', (): void => {
    expect(applied(SOURCE, insertArchitecturePiece(SOURCE, at('api: '), 'link', 'fr'))).toContain(
      '\n}\nvps.api -> |vps.base|\n\nsite ->',
    );
    expect(
      applied(SOURCE, insertArchitecturePiece(SOURCE, at('site: Si'), 'link', 'fr')),
    ).toContain('site -> |vps.base|');
    expect(applied(SOURCE, insertArchitecturePiece(SOURCE, SOURCE.length, 'link', 'fr'))).toContain(
      ': HTTPS\nvps.api -> |vps.base|',
    );
  });

  it('writes a link in a group that nothing closes', (): void => {
    const source: string = 'g: G {\n  a: A\n  b: B';
    expect(applied(source, insertArchitecturePiece(source, 8, 'link', 'fr'))).toBe(
      'g: G {\n  a: A\n  g.a -> |g.b|\n  b: B',
    );
  });

  it('needs two elements to write a link', (): void => {
    expect(insertArchitecturePiece('a: A', 4, 'link', 'fr')).toBeNull();
  });
});

describe('setArchitectureIcon', (): void => {
  it('gives a logo to the element of the caret, whatever its text holds', (): void => {
    expect(applied(SOURCE, setArchitectureIcon(SOURCE, at('api: '), 'nestjs', 'NestJS'))).toContain(
      'api: "Mon API {v2} #1" {icon: nestjs}||\n',
    );
    expect(applied(SOURCE, setArchitectureIcon(SOURCE, at('base: '), 'mysql', 'MySQL'))).toContain(
      '{icon: mysql; ||shape: store}',
    );
  });

  it('replaces the logo of an element and of a group', (): void => {
    expect(applied(SOURCE, setArchitectureIcon(SOURCE, at('site: '), 'react', 'React'))).toContain(
      'site: Site {icon: react||}',
    );
    expect(applied(SOURCE, setArchitectureIcon(SOURCE, at('vps: '), 'docker', 'Docker'))).toContain(
      'vps: Serveur {\n  icon: docker||\n  api',
    );
    expect(
      applied('g: G {\n  a: A\n}', setArchitectureIcon('g: G {\n  a: A\n}', 2, 'docker', 'Docker')),
    ).toBe('g: G {\n  icon: |docker|\n  a: A\n}');
  });

  it('writes a new element anywhere else', (): void => {
    expect(applied(SOURCE, setArchitectureIcon(SOURCE, SOURCE.length, 'nginx', 'Nginx'))).toContain(
      ': HTTPS\nnginx: |Nginx| {icon: nginx}',
    );
  });
});

describe('architectureIconTarget', (): void => {
  it('names the element or the group that takes the logo', (): void => {
    const target = (words: string): string | null => architectureIconTarget(SOURCE, at(words));
    expect(
      ['site: S', 'vps: S', 'icon: server', 'api: ', 'vps.api: H', 'direction'].map(target),
    ).toEqual(['site', 'vps', 'vps', 'api', null, null]);
  });
});

describe('describeArchitecture', (): void => {
  it('opens the line under the direction, first without one, and goes to an existing one', (): void => {
    expect(applied(SOURCE, describeArchitecture(SOURCE))).toContain(
      'direction: right\ndescription: ||\n\nsite',
    );
    expect(applied('a: A', describeArchitecture('a: A'))).toBe('description: ||\na: A');
    expect(applied('description:\na: A', describeArchitecture('description:\na: A'))).toBe(
      'description:||\na: A',
    );
  });
});

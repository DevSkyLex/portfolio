import { describe, expect, it } from 'vitest';
import type { DiagramKindId } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-kind-id.type';
import type { MermaidBox } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/mermaid-box.interface';
import type { MermaidColour } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/mermaid-colour.type';
import type { SourceEdit } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/source-edit.interface';
import {
  colourMermaidBox,
  mermaidBoxAt,
} from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/mermaid-source/mermaid-source.utils';

/** Name of the box under the bar, and the source once it has the colour. */
function coloured(
  kind: DiagramKindId,
  marked: string,
  colour: MermaidColour = 'accent',
): readonly [string, string] | null {
  const source: string = marked.replace('|^', '');
  const box: MermaidBox | null = mermaidBoxAt(source, marked.indexOf('|^'), kind);
  if (!box) return null;
  const edit: SourceEdit = colourMermaidBox(box, colour);
  return [box.name, source.slice(0, edit.from) + edit.text + source.slice(edit.to)];
}

describe('mermaidBoxAt', (): void => {
  it('finds the box that the caret touches in a flowchart, else the one before it', (): void => {
    const line = (marked: string): readonly [string, string] | null =>
      coloured('flowchart', `flowchart LR\n  ${marked}`);
    expect(line('a|^ --> b[Un "x"]')).toEqual(['a', 'flowchart LR\n  a:::accent --> b[Un "x"]']);
    expect(line('a -->|oui| b["Texte (long)|^"]')?.[1]).toContain('b["Texte (long)"]:::accent');
    expect(line('a -- un mot -->|^ mon-api([Fin])')?.[0]).toBe('a');
    expect(line('|^  a-->b')?.[0]).toBe('a');
    expect(line('a-->b|^')?.[1]).toContain('a-->b:::accent');
    expect(line('a --x b|^')?.[1]).toContain('a --x b:::accent');
    expect(line('a & b|^ -.-> c{{d}}')?.[1]).toContain('a & b:::accent -.-> c{{d}}');
    expect(line('a ==> été|^[(Base)]')?.[1]).toContain('été[(Base)]:::accent');
  });

  it('changes and takes away the colour that a box has, wherever it is written', (): void => {
    const source: string = 'flowchart LR\n  a:::success --> b\n  b --> a|^';
    expect(coloured('flowchart', source)?.[1]).toContain('a:::accent --> b\n  b --> a');
    expect(coloured('flowchart', source, 'success')?.[1]).toContain('  a --> b\n  b --> a');
    expect(mermaidBoxAt('flowchart LR\n  a:::mine', 16, 'flowchart')).toMatchObject({
      name: 'a',
      colour: null,
    });
  });

  it('reads no box on the lines that name none', (): void => {
    expect(coloured('flowchart', 'flow|^chart LR\n  a --> b')).toBeNull();
    expect(coloured('flowchart', 'flowchart LR\n  accDescr: Un |^texte')).toBeNull();
    expect(
      coloured('flowchart', 'flowchart LR\n  accDescr {\n    Un |^texte\n  }\n  a'),
    ).toBeNull();
    expect(coloured('flowchart', 'flowchart LR\n  subgraph Ti|^tre\n    a\n  end')).toBeNull();
    expect(coloured('sequence', 'sequenceDiagram\n  A->>B|^: ok')).toBeNull();
  });

  it('writes the colour of a state on a line where Mermaid reads it', (): void => {
    const head: string = 'stateDiagram-v2\n  ';
    expect(coloured('state', `${head}[*] --> Prêt|^`)?.[1]).toBe(`${head}[*] --> Prêt:::accent`);
    expect(coloured('state', `${head}A --> B|^ : envoyer`)?.[1]).toBe(
      `${head}A --> B:::accent : envoyer`,
    );
    expect(coloured('state', `${head}A|^ : Un texte\n  A --> B`)?.[1]).toBe(
      `${head}A : Un texte\n  A:::accent --> B`,
    );
    expect(coloured('state', `${head}state "En attente" as W|^`)?.[1]).toBe(
      `${head}state "En attente" as W\n  W:::accent`,
    );
    expect(coloured('state', `${head}state A|^ {\n    B --> C\n  }`)).toBeNull();
  });

  it('writes the colour of a class where it is declared, not on a relation', (): void => {
    const head: string = 'classDiagram\n  ';
    expect(coloured('class', `${head}class A|^ {\n    +int x\n  }`)?.[1]).toBe(
      `${head}class A:::accent {\n    +int x\n  }`,
    );
    expect(coloured('class', `${head}A <|-- B|^ : est\n  class B["Un b"]`)?.[1]).toBe(
      `${head}A <|-- B : est\n  class B["Un b"]:::accent`,
    );
    expect(coloured('class', `${head}A|^ "1" --> "*" B`)?.[1]).toBe(
      `${head}A "1" --> "*" B\n  class A:::accent`,
    );
    expect(coloured('class', `${head}class A {\n    +int |^x\n  }`)).toBeNull();
  });
});

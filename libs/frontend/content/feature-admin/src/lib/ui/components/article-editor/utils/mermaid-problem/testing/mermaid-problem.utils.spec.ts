import { describe, expect, it } from 'vitest';
import type { DiagramProblem } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-problem.interface';
import { mermaidProblem } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/mermaid-problem/mermaid-problem.utils';

const SOURCE: string = '%% note\nflowchart LR\n  a --> b\n  b[Texte (avec)] --> c';

const problem = (message: string, shape: object = {}, source: string = SOURCE): DiagramProblem => {
  const { text, ...rest }: DiagramProblem = mermaidProblem(
    Object.assign(new Error(message), shape),
    source,
  );
  return { ...rest, text: text.replaceAll('\u00a0', ' ') };
};

describe('mermaidProblem', (): void => {
  it('finds the line of the source and the sign that was refused', (): void => {
    const message: string = "Parse error on line 3:\n...Texte (avec\nExpecting 'SQE', got 'PS'";
    expect(problem(message, { hash: { text: '(', token: 'PS', line: 2 } })).toEqual({
      line: 4,
      text: '« ( » n’est pas attendu ici : mettez entre guillemets " " un texte qui le contient.',
      detail: message,
    });
  });

  it('puts an unfinished source on its last line', (): void => {
    const hash: object = { text: '', token: 1, loc: { first_line: 3, last_line: 9 } };
    expect(
      problem('Parse error on line 9:', { hash }, 'flowchart LR\n  a --> b\n  b[Texte'),
    ).toMatchObject({
      line: 3,
      text: 'Le code s’arrête trop tôt : il manque une fin, comme un crochet, une valeur ou « end ».',
    });
  });

  it('reads the errors of the newer parsers', (): void => {
    const source: string = 'pie\n  "a" : 1\n  "b" : deux';
    const result: object = {
      lexerErrors: [{ line: 3, column: 9, message: 'unexpected character: ->d<- at offset: 31' }],
      parserErrors: [],
    };
    expect(problem('Parsing failed', { result }, source)).toMatchObject({
      line: 3,
      text: '« d » n’est pas attendu ici.',
    });
    const token: object = { startLine: 2, image: 'comit' };
    expect(
      problem(
        'Parsing failed',
        { result: { lexerErrors: [], parserErrors: [{ token }] } },
        'gitGraph\n  comit',
      ),
    ).toMatchObject({ line: 2, text: '« comit » n’est pas attendu ici.' });
  });

  it('says that the kind of the diagram is unknown or missing', (): void => {
    const unknown: object = { name: 'UnknownDiagramError' };
    expect(problem('No diagram type detected', unknown, 'organigramme LR')).toMatchObject({
      line: 1,
      text: '« organigramme » n’est pas un type de schéma : commencez par exemple par flowchart LR.',
    });
    expect(problem('No diagram type detected', unknown, '%% note').text).toContain('est vide');
  });

  it('finds the line of the errors that only name a text', (): void => {
    expect(
      problem(
        'There can be only one root. No parent could be found for ("C")',
        {},
        'mindmap\n  root\n  C',
      ),
    ).toMatchObject({
      line: 3,
      text: 'Une seule idée tient au centre : décalez « C » de deux espaces.',
    });
    expect(
      problem(
        'Trying to checkout branch',
        { hash: { text: 'checkout nulle' } },
        'gitGraph\n  checkout nulle',
      ),
    ).toMatchObject({ line: 2, text: '« checkout nulle » n’est pas attendu ici.' });
  });

  it('keeps a plain sentence for anything else', (): void => {
    expect(problem('Boom')).toEqual({
      line: null,
      text: 'Ce code n’est pas compris.',
      detail: 'Boom',
    });
    expect(mermaidProblem('Boom', SOURCE).detail).toBe('Boom');
  });
});

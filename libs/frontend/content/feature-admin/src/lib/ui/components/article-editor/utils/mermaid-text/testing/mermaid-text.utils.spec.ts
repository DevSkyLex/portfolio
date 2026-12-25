import { describe, expect, it } from 'vitest';
import {
  mermaidSourceLine,
  mermaidText,
} from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/mermaid-text/mermaid-text.utils';

const SOURCE: string = [
  '---',
  'title: Un titre',
  '---',
  '%% Une note',
  '%%{init: {"look": "classic"}}%%',
  '',
  'flowchart LR',
  '  %% Une autre note',
  '  a --> b',
  '  b[Texte (avec)] --> c',
].join('\r\n');

describe('mermaidText', (): void => {
  it('takes out what Mermaid does not parse', (): void => {
    expect(mermaidText(SOURCE).text).toBe('flowchart LR\n  a --> b\n  b[Texte (avec)] --> c');
    expect(mermaidText('pie\n  "a" : 1').text).toBe('pie\n  "a" : 1');
  });

  it('gives back the line of the source behind the one of an error', (): void => {
    expect([1, 2, 3].map((line: number): number => mermaidSourceLine(SOURCE, line))).toEqual([
      7, 9, 10,
    ]);
  });

  it('holds a line inside the source', (): void => {
    expect(mermaidSourceLine('flowchart LR\n  a -->\n\n', 5)).toBe(2);
    expect(mermaidSourceLine('', 1)).toBe(1);
  });
});

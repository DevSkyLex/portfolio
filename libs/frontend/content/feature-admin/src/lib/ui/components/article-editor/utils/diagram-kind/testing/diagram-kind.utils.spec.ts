import { describe, expect, it } from 'vitest';
import {
  ARCHITECTURE_KIND,
  MERMAID_KINDS,
} from '@internal/content-web-feature-admin/lib/ui/components/article-editor/constants/diagram-kinds.constants';
import type { DiagramKind } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-kind.interface';
import {
  diagramKindOf,
  isDiagramLanguage,
} from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/diagram-kind/diagram-kind.utils';

describe('diagramKindOf', (): void => {
  it.each([ARCHITECTURE_KIND, ...MERMAID_KINDS])(
    'recognises the example of $label in both languages',
    (kind: DiagramKind): void => {
      expect(diagramKindOf({ language: kind.language, source: kind.example.fr })).toBe(kind);
      expect(diagramKindOf({ language: kind.language, source: kind.example.en })).toBe(kind);
    },
  );

  it('reads the kind past front matter and comments, and tells the ones it does not know', (): void => {
    const source: string = '---\ntitle: a\n---\n%% note\ngraph TD\n  a --> b';
    expect(diagramKindOf({ language: 'mermaid', source })?.id).toBe('flowchart');
    expect(diagramKindOf({ language: 'mermaid', source: 'journey\n  title a' })).toBeNull();
    expect(diagramKindOf({ language: 'mermaid', source: '' })).toBeNull();
  });
});

describe('isDiagramLanguage', (): void => {
  it('knows the two languages that the site draws', (): void => {
    expect(['architecture', 'mermaid', 'ts', null].map(isDiagramLanguage)).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });
});

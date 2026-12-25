import {
  ARCHITECTURE_KIND,
  MERMAID_KINDS,
} from '@internal/content-web-feature-admin/lib/ui/components/article-editor/constants/diagram-kinds.constants';
import type { DiagramKind } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-kind.interface';
import type { DiagramLanguage } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-language.type';
import type { DiagramSource } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-source.interface';
import { mermaidText } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/mermaid-text/mermaid-text.utils';

/**
 * Function isDiagramLanguage
 *
 * @description
 * Whether the public page draws the code blocks of a language (D40).
 *
 * @param {unknown} language - Value of `codeBlock.attrs.language`.
 *
 * @returns {boolean} `true` for an architecture or a Mermaid diagram.
 */
export function isDiagramLanguage(language: unknown): language is DiagramLanguage {
  return language === 'architecture' || language === 'mermaid';
}

/**
 * Function diagramKindOf
 *
 * @description
 * Kind of a diagram, read in the first word of a Mermaid source as Mermaid does.
 *
 * @param {DiagramSource} diagram - Diagram of the article.
 *
 * @returns {DiagramKind | null} Kind, or `null` for a Mermaid source that is empty or of a kind that the editor does not offer.
 */
export function diagramKindOf({ language, source }: DiagramSource): DiagramKind | null {
  if (language === 'architecture') return ARCHITECTURE_KIND;
  const header: string = /^[\w-]+/.exec(mermaidText(source).text)?.[0] ?? '';
  return MERMAID_KINDS.find((kind: DiagramKind): boolean => kind.headers.includes(header)) ?? null;
}

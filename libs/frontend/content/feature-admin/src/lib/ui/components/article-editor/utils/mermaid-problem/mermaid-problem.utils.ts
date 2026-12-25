import type { DiagramProblem } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-problem.interface';
import {
  mermaidSourceLine,
  mermaidText,
} from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/mermaid-text/mermaid-text.utils';

/** Longest message of Mermaid kept as the detail of a problem. */
const MAX_DETAIL: number = 600;

/** Position given by the older parsers of Mermaid (jison). */
interface MermaidHash {
  readonly text?: unknown;
  readonly token?: unknown;
  readonly loc?: { readonly first_line?: unknown };
}

/** Errors given by its newer ones (langium): the end of the source has no line of its own. */
interface MermaidResult {
  readonly lexerErrors?: readonly { readonly line?: number; readonly message?: string }[];
  readonly parserErrors?: readonly {
    readonly token?: { readonly startLine?: number; readonly image?: string };
    readonly previousToken?: { readonly startLine?: number };
  }[];
}

/** Where Mermaid stopped: the line of the text that it read, the piece it refused, and whether that is the end. */
interface MermaidStop {
  readonly line: number | null;
  readonly text: string;
  readonly end: boolean;
}

function lineOf(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

function readStop(error: object, message: string): MermaidStop {
  const { hash, result }: { hash?: MermaidHash; result?: MermaidResult } = error;
  const lexer: NonNullable<MermaidResult['lexerErrors']>[number] | undefined =
    result?.lexerErrors?.[0];
  if (lexer) {
    const text: string = /->(.+?)<-/s.exec(lexer.message ?? '')?.[1] ?? '';
    return { line: lineOf(lexer.line), text, end: false };
  }
  const parser: NonNullable<MermaidResult['parserErrors']>[number] | undefined =
    result?.parserErrors?.[0];
  if (parser) {
    const line: number | null = lineOf(parser.token?.startLine);
    return {
      line: line ?? lineOf(parser.previousToken?.startLine),
      text: parser.token?.image ?? '',
      end: line === null,
    };
  }
  // The end of the source is the token 1 or EOF, told one line too far.
  const end: boolean = hash?.token === 1 || hash?.token === 'EOF';
  const told: number | null = lineOf(Number(/\bline (\d+)/i.exec(message)?.[1]));
  return {
    line: end ? (lineOf(hash?.loc?.first_line) ?? told) : told,
    text: typeof hash?.text === 'string' ? hash.text : '',
    end,
  };
}

/** First line of the source that holds a text, for the errors that name it without its line. */
function lineWith(source: string, text: string): number | null {
  if (!text.trim()) return null;
  const index: number = source
    .split(/\r\n?|\n/)
    .findIndex((line: string): boolean => line.includes(text.trim()));
  return index < 0 ? null : index + 1;
}

function sentence({ end, line, text }: MermaidStop, message: string): string {
  if (end)
    return $localize`:@@admin.article.diagram.error.mermaid.end:Le code s’arrête trop tôt\u00a0: il manque une fin, comme un crochet, une valeur ou «\u00a0end\u00a0».`;
  if (line !== null && text !== '' && !text.trim())
    return $localize`:@@admin.article.diagram.error.mermaid.incomplete:Cette ligne n’est pas complète.`;
  const piece: string = text.trim();
  if (/^[()[\]{}|<>"]/.test(piece))
    return $localize`:@@admin.article.diagram.error.mermaid.sign:«\u00a0${piece}:piece:\u00a0» n’est pas attendu ici\u00a0: mettez entre guillemets " " un texte qui le contient.`;
  if (piece)
    return $localize`:@@admin.article.diagram.error.mermaid.piece:«\u00a0${piece}:piece:\u00a0» n’est pas attendu ici.`;
  return /^lexical error/i.test(message)
    ? $localize`:@@admin.article.diagram.error.mermaid.lexical:Un signe de cette ligne n’est pas compris.`
    : $localize`:@@admin.article.diagram.error.mermaid.other:Ce code n’est pas compris.`;
}

/**
 * Function mermaidProblem
 *
 * @description
 * Says in plain words what Mermaid refused and on which line of the source as typed, front matter and comments
 * included. Its own message, technical and in English, stays as the detail.
 *
 * @param {unknown} error - Error thrown by Mermaid.
 * @param {string} source - Source that it refused.
 *
 * @returns {DiagramProblem} Problem shown beside the source.
 */
export function mermaidProblem(error: unknown, source: string): DiagramProblem {
  const known: Error = error instanceof Error ? error : new Error(String(error));
  const detail: string = known.message.trim().slice(0, MAX_DETAIL);
  if (known.name === 'UnknownDiagramError') {
    const header: string = /^\S+/.exec(mermaidText(source).text)?.[0] ?? '';
    return {
      line: mermaidSourceLine(source, 1),
      text: header
        ? $localize`:@@admin.article.diagram.error.mermaid.unknown:«\u00a0${header}:header:\u00a0» n’est pas un type de schéma\u00a0: commencez par exemple par flowchart LR.`
        : $localize`:@@admin.article.diagram.error.mermaid.empty:Le schéma est vide\u00a0: commencez par son type, par exemple flowchart LR.`,
      detail,
    };
  }
  const root: string | undefined = /only one root.*\("(.*?)"\)/s.exec(detail)?.[1];
  if (root !== undefined) {
    return {
      line: lineWith(source, root),
      text: $localize`:@@admin.article.diagram.error.mermaid.root:Une seule idée tient au centre\u00a0: décalez «\u00a0${root}:idea:\u00a0» de deux espaces.`,
      detail,
    };
  }
  const stop: MermaidStop = readStop(known, detail);
  return {
    line: stop.line === null ? lineWith(source, stop.text) : mermaidSourceLine(source, stop.line),
    text: sentence(stop, detail),
    detail,
  };
}

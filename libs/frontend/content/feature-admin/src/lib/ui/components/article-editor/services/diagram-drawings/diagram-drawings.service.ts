import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal, type Signal, type WritableSignal } from '@angular/core';
import {
  AdminDiagramsApiService,
  ARCHITECTURE_LIMITS,
  type ArchitecturePreview,
} from '@vfortin/content-web-data-access/admin';
import { renderMermaid, type RenderedDiagram } from '@vfortin/content-web-ui';
import { firstValueFrom, takeUntil } from 'rxjs';
import type { DiagramDrawing } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-drawing.type';
import type { DiagramSource } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-source.interface';
import { architectureProblem } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/architecture-problem/architecture-problem.utils';
import { mermaidProblem } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/mermaid-problem/mermaid-problem.utils';

/** Drawings kept: those of both languages of a long article and the last steps of an undo. */
const KEPT: number = 60;

/**
 * Service DiagramDrawingsService
 * @class DiagramDrawingsService
 *
 * @description
 * Draws the diagrams of the article editor as the public page does (D40): an architecture through the content service, the
 * rest with Mermaid in the browser. A source drawn once is never drawn again while its colours stay those of the page.
 */
@Injectable({ providedIn: 'root' })
export class DiagramDrawingsService {
  // #region Properties
  /**
   * Property look
   * @readonly
   *
   * @description
   * Theme and contrast of the page, whose colours are inside a Mermaid drawing (D60).
   *
   * @type {Signal<string>}
   */
  public readonly look: Signal<string>;

  /**
   * Property connections
   * @readonly
   *
   * @description
   * Number of times that the network came back: what could not be drawn is drawn again then.
   *
   * @type {Signal<number>}
   */
  public readonly connections: Signal<number>;

  /**
   * Property api
   * @readonly
   *
   * @description
   * Lays out the architectures.
   *
   * @type {AdminDiagramsApiService}
   */
  private readonly api: AdminDiagramsApiService =
    inject<AdminDiagramsApiService>(AdminDiagramsApiService);

  /**
   * Property document
   * @readonly
   *
   * @description
   * Page whose theme gives the colours.
   *
   * @type {Document}
   */
  private readonly document: Document = inject<Document>(DOCUMENT);

  /**
   * Property known
   * @readonly
   *
   * @description
   * Answers already had, the least recently used first.
   *
   * @type {Map<string, DiagramDrawing>}
   */
  private readonly known: Map<string, DiagramDrawing> = new Map<string, DiagramDrawing>();
  // #endregion

  // #region Constructor
  /**
   * Constructor
   *
   * @description
   * Follows the theme and the contrast of the page, and the network, as long as the administration is open.
   */
  public constructor() {
    const root: HTMLElement = this.document.documentElement;
    const read = (): string =>
      `${root.getAttribute('data-theme') ?? ''} ${root.getAttribute('data-contrast') ?? ''}`;
    const look: WritableSignal<string> = signal<string>(read());
    new MutationObserver((): void => look.set(read())).observe(root, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-contrast'],
    });
    this.look = look.asReadonly();
    const connections: WritableSignal<number> = signal<number>(0);
    this.document.defaultView?.addEventListener('online', (): void =>
      connections.update((count: number): number => count + 1),
    );
    this.connections = connections.asReadonly();
  }
  // #endregion

  // #region Methods
  /**
   * Method peek
   * @method peek
   *
   * @description
   * Answer already had for a source.
   *
   * @param {DiagramSource} diagram - Diagram of the article.
   *
   * @returns {DiagramDrawing | null} Drawing or errors, `null` for a new source.
   */
  public peek(diagram: DiagramSource): DiagramDrawing | null {
    const key: string = this.key(diagram);
    const drawing: DiagramDrawing | undefined = this.known.get(key);
    if (!drawing) return null;
    this.known.delete(key);
    this.known.set(key, drawing);
    return drawing;
  }

  /**
   * Method draw
   * @method draw
   *
   * @description
   * Draws a source, or says why it cannot be drawn. A failure that says nothing of the source (the network, the session,
   * the library that does not load) is not kept.
   *
   * @param {DiagramSource} diagram - Diagram of the article.
   * @param {AbortSignal} abort - Gives up a drawing that is no longer wanted.
   *
   * @returns {Promise<DiagramDrawing | null>} Drawing, errors or failure; `null` once given up.
   */
  public async draw(diagram: DiagramSource, abort: AbortSignal): Promise<DiagramDrawing | null> {
    const key: string = this.key(diagram);
    const drawing: DiagramDrawing | null = await (diagram.language === 'architecture'
      ? this.drawArchitecture(diagram.source, abort)
      : this.drawMermaid(diagram.source, abort));
    if (abort.aborted) return null;
    if (drawing && drawing.state !== 'unreachable') {
      this.known.set(key, drawing);
      for (const old of this.known.keys()) {
        if (this.known.size <= KEPT) break;
        this.known.delete(old);
      }
    }
    return drawing;
  }

  /**
   * Method key
   *
   * @description
   * What a drawing depends on: an architecture takes the colours of the page by itself.
   *
   * @param {DiagramSource} diagram - Diagram of the article.
   *
   * @returns {string} Key of its answer.
   */
  private key({ language, source }: DiagramSource): string {
    return language === 'architecture' ? `|${source}` : `${this.look()}|${source}`;
  }

  /**
   * Method drawArchitecture
   *
   * @description
   * Asks the content service for the drawing or the errors of a source. One over its limit is not sent.
   *
   * @param {string} source - Architecture source, as typed.
   * @param {AbortSignal} abort - Cancels the request.
   *
   * @returns {Promise<DiagramDrawing>} Drawing, errors or failure.
   */
  private async drawArchitecture(source: string, abort: AbortSignal): Promise<DiagramDrawing> {
    if (source.length > ARCHITECTURE_LIMITS.source) return this.tooLong();
    const givenUp: Promise<void> = new Promise<void>((resolve: () => void): void =>
      abort.addEventListener('abort', resolve, { once: true }),
    );
    try {
      const preview: ArchitecturePreview = await firstValueFrom(
        this.api.previewArchitecture(source).pipe(takeUntil(givenUp)),
      );
      return preview.ok
        ? { state: 'drawn', picture: { kind: 'architecture', diagram: preview.diagram } }
        : { state: 'broken', problems: preview.errors.map(architectureProblem) };
    } catch {
      return { state: 'unreachable' };
    }
  }

  /**
   * Method drawMermaid
   *
   * @description
   * Draws a source with Mermaid. Its image is decoded before it is given, so that it takes the place of the last one
   * without a blank frame.
   *
   * @param {string} source - Mermaid source, as typed.
   * @param {AbortSignal} abort - Gives up a drawing that waits for its turn.
   *
   * @returns {Promise<DiagramDrawing | null>} Drawing, errors or failure; `null` once given up.
   */
  private async drawMermaid(source: string, abort: AbortSignal): Promise<DiagramDrawing | null> {
    if (source.length > ARCHITECTURE_LIMITS.source) return this.tooLong();
    try {
      const dark: boolean = !this.look().startsWith('light');
      const image: RenderedDiagram | null = await renderMermaid(this.document, source, dark, abort);
      if (abort.aborted) return null;
      // A header alone: Mermaid draws nothing and says nothing.
      if (!image) {
        return { state: 'broken', problems: [architectureProblem({ line: 1, code: 'empty' })] };
      }
      const copy: HTMLImageElement = this.document.createElement('img');
      copy.src = image.url;
      await copy.decode?.().catch((): void => undefined);
      return { state: 'drawn', picture: { kind: 'mermaid', image, source } };
    } catch (error) {
      if (abort.aborted) return null;
      // The library itself did not load: nothing is known of the source.
      return error instanceof TypeError && /module|import/i.test(error.message)
        ? { state: 'unreachable' }
        : { state: 'broken', problems: [mermaidProblem(error, source)] };
    }
  }

  /**
   * Method tooLong
   *
   * @description
   * Refusal of a source over the limit, the same for both languages.
   *
   * @returns {DiagramDrawing} Error of its first line.
   */
  private tooLong(): DiagramDrawing {
    return {
      state: 'broken',
      problems: [
        architectureProblem({
          line: 1,
          code: 'source-too-long',
          max: ARCHITECTURE_LIMITS.source,
        }),
      ],
    };
  }
  // #endregion
}

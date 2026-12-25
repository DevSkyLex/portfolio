import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  type InputSignal,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { ArticleDiagramFrameComponent } from '@internal/content-web-ui/lib/article/components/article-diagram/components/article-diagram-frame/article-diagram-frame.component';
import { DIAGRAM_REACHED } from '@internal/content-web-ui/lib/article/components/article-diagram/tokens/diagram-reached/diagram-reached.token';
import type { RenderedDiagram } from '@internal/content-web-ui/lib/article/components/article-diagram/models/rendered-diagram/rendered-diagram.interface';
import { renderMermaid } from '@internal/content-web-ui/lib/article/components/article-diagram/utils/render-mermaid/render-mermaid.utils';
import { ARTICLE_TYPOGRAPHY } from '@internal/content-web-ui/lib/article/constants/article-typography.constants';

type RenderedSource = { readonly source: string; readonly image: RenderedDiagram };

/**
 * Where a diagram is near: from one window under the one that the reader sees, and all that stands above, which a link to a
 * section may have passed.
 */
const NEAR: string = '100000px 0px 100% 0px';

/**
 * Renders a Mermaid block after hydration, once the reader comes near one of them: the drawing library weighs more than the
 * rest of the page. The readable source stays as a fallback.
 */
@Component({
  selector: 'content-article-diagram',
  imports: [ArticleDiagramFrameComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `
    @if (diagram(); as image) {
      <content-article-diagram-frame
        [size]="image"
        [description]="image.description || defaultDescription"
        [source]="source()"
        [copyLabel]="copyLabel"
      >
        <ng-template>
          <!-- Paper is light: a drawing of the dark theme turns over on it. -->
          <img
            class="block size-full max-w-none in-data-[theme=dark]:print:hue-rotate-180 in-data-[theme=dark]:print:invert"
            [src]="image.url"
            [width]="image.width"
            [height]="image.height"
            [alt]="image.description || defaultDescription"
            draggable="false"
            (error)="rendered.set(null)"
          />
        </ng-template>
      </content-article-diagram-frame>
    } @else {
      <pre
        tabindex="0"
        role="group"
        [attr.aria-label]="defaultDescription"
        [class]="fallbackClass"
      ><code>{{ source() }}</code></pre>
    }
  `,
})
export class ArticleDiagramComponent {
  public readonly source: InputSignal<string> = input.required<string>();

  protected readonly fallbackClass: string = ARTICLE_TYPOGRAPHY.codeBlock;
  protected readonly defaultDescription: string = $localize`:@@project.diagram.description:Diagramme Mermaid`;
  protected readonly copyLabel: string = $localize`:@@project.diagram.copy:Copier le code Mermaid`;
  protected readonly rendered: WritableSignal<RenderedSource | null> = signal(null);
  protected readonly diagram: Signal<RenderedDiagram | null> = computed(() => {
    const rendered: RenderedSource | null = this.rendered();
    return rendered?.source === this.source() ? rendered.image : null;
  });

  private readonly document: Document = inject<Document>(DOCUMENT);
  private readonly destroyRef: DestroyRef = inject<DestroyRef>(DestroyRef);
  private readonly theme: WritableSignal<string | null> = signal(null);
  /** Whether the page has more contrast (D60): the drawing takes its greys. */
  private readonly contrast: WritableSignal<string | null> = signal(null);
  /** Font that the reader chose (D60): the drawing takes it too. */
  private readonly font: WritableSignal<string | null> = signal(null);
  private readonly reached: WritableSignal<boolean> =
    inject<WritableSignal<boolean>>(DIAGRAM_REACHED);

  public constructor() {
    const host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender((): void => {
      const root: HTMLElement = this.document.documentElement;
      const readDisplay = (): void => {
        this.theme.set(root.getAttribute('data-theme'));
        this.contrast.set(root.getAttribute('data-contrast'));
        this.font.set(root.getAttribute('data-font'));
      };
      const observer: MutationObserver = new MutationObserver(readDisplay);
      observer.observe(root, {
        attributes: true,
        attributeFilter: ['data-theme', 'data-contrast', 'data-font'],
      });
      this.destroyRef.onDestroy((): void => observer.disconnect());
      readDisplay();
      this.followReader(host);
    });
    afterRenderEffect((onCleanup: (cleanup: () => void) => void): void => {
      const source: string = this.source();
      const dark: boolean = this.theme() !== 'light';
      this.contrast();
      this.font();
      if (!this.reached() || !source.trim()) return;
      const controller: AbortController = new AbortController();
      onCleanup((): void => controller.abort());
      void this.render(source, dark, controller.signal);
    });
  }

  /** Says that the reader is near, at once where the browser cannot tell. */
  private followReader(host: HTMLElement): void {
    if (typeof IntersectionObserver === 'undefined') {
      this.reached.set(true);
      return;
    }
    const observer: IntersectionObserver = new IntersectionObserver(
      (entries: IntersectionObserverEntry[]): void => {
        if (!entries.some((entry: IntersectionObserverEntry): boolean => entry.isIntersecting))
          return;
        observer.disconnect();
        this.reached.set(true);
      },
      { rootMargin: NEAR },
    );
    observer.observe(host);
    this.destroyRef.onDestroy((): void => observer.disconnect());
  }

  private async render(source: string, dark: boolean, abort: AbortSignal): Promise<void> {
    try {
      const image: RenderedDiagram | null = await renderMermaid(this.document, source, dark, abort);
      if (!abort.aborted) this.rendered.set(image === null ? null : { source, image });
    } catch {
      if (!abort.aborted) this.rendered.set(null);
    }
  }
}

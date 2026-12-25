import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  afterNextRender,
  afterRenderEffect,
  inject,
  input,
  signal,
  viewChild,
  type ElementRef,
  type InputSignal,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { SiteContentService } from '@vfortin/content-web-data-access';

/** Sections of an article, as the content service gives them. */
type Sections = NonNullable<ReturnType<SiteContentService['project']>>['sections'];

/** Space between the bar and the ends of its entry, in pixels: the one of the mark that the link draws. */
const INSET: number = 6;

/** Place of the bar in the list, in pixels. */
interface Place {
  readonly top: number;
  readonly height: number;
}

/**
 * Component ArticleContentsComponent
 * @class ArticleContentsComponent
 *
 * @description
 * Lists the sections of an article and marks the one being read with a bar that slides from one entry to the
 * next (D59). Its host decides where the list stands and from which width it shows.
 */
@Component({
  selector: 'content-article-contents',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './article-contents.component.html',
})
export class ArticleContentsComponent {
  // #region Properties
  /** Sections to list, in the order of the article. */
  public readonly sections: InputSignal<Sections> = input.required<Sections>();

  /** Identifier of the section being read. */
  public readonly active: InputSignal<string | null> = input.required<string | null>();

  /** List whose entries are measured. */
  private readonly list: Signal<ElementRef<HTMLElement>> =
    viewChild.required<ElementRef<HTMLElement>>('list');

  /** Place of the bar; `null` on the server and while the list is hidden, where nothing can be measured. */
  protected readonly mark: WritableSignal<Place | null> = signal<Place | null>(null, {
    equal: (a: Place | null, b: Place | null): boolean =>
      a?.top === b?.top && a?.height === b?.height,
  });
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Moves the bar once the current entry has changed, and again when the list shows, hides or wraps otherwise.
   */
  public constructor() {
    const destroyRef: DestroyRef = inject<DestroyRef>(DestroyRef);
    const view: (Window & typeof globalThis) | null = inject<Document>(DOCUMENT).defaultView;
    afterRenderEffect({ read: (): void => this.place() });
    afterNextRender((): void => {
      if (!view?.ResizeObserver) return;
      const observer: ResizeObserver = new view.ResizeObserver((): void => this.place());
      observer.observe(this.list().nativeElement);
      destroyRef.onDestroy((): void => observer.disconnect());
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method place
   * @method place
   *
   * @description
   * Reads the place of the current entry in the list.
   *
   * @returns {void}
   */
  private place(): void {
    const index: number = this.sections().findIndex(
      (section: Sections[number]): boolean => section.id === this.active(),
    );
    const entry: HTMLElement | null =
      this.list().nativeElement.querySelectorAll<HTMLElement>('a')[index] ?? null;
    this.mark.set(
      entry && entry.offsetHeight > 0
        ? { top: entry.offsetTop + INSET, height: entry.offsetHeight - 2 * INSET }
        : null,
    );
  }
  // #endregion
}

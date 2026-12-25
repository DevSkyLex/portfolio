import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  LOCALE_ID,
  output,
  signal,
  type InputSignal,
  type OutputEmitterRef,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  lucideChevronDown,
  lucideChevronUp,
  lucideLoaderCircle,
  lucideTriangleAlert,
} from '@ng-icons/lucide';
import { ButtonDirective } from '@vfortin/ui';
import { DiagramPictureComponent } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/components/diagram-picture/diagram-picture.component';
import { DiagramProblemsComponent } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/components/diagram-problems/diagram-problems.component';
import type { DiagramBlock } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-block.interface';
import type { DiagramPicture } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-picture.type';
import type { DiagramSource } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-source.interface';
import type { LiveDrawing } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/live-drawing.interface';
import { liveDrawing } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/live-drawing/live-drawing.utils';

/** A diagram is drawn from this distance of the screen, before it comes into view. */
const NEAR: string = '600px 0px';

/**
 * Component DiagramBlockComponent
 * @class DiagramBlockComponent
 *
 * @description
 * What stands under the code of a diagram in the article editor: the button that unfolds a long source, the drawing that follows it,
 * and a bar with what is wrong or missing and the way to the dialog.
 */
@Component({
  selector: 'content-diagram-block',
  imports: [ButtonDirective, DiagramPictureComponent, DiagramProblemsComponent, NgIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The text of the article may be in another language than the administration (WCAG 3.1.2).
  host: { '[attr.lang]': 'locale', 'data-slot': 'diagram-block' },
  templateUrl: './diagram-block.component.html',
})
export class DiagramBlockComponent {
  // #region Properties
  /**
   * Property block
   * @readonly
   *
   * @description
   * Diagram of the article.
   *
   * @type {InputSignal<DiagramBlock>}
   */
  public readonly block: InputSignal<DiagramBlock> = input.required<DiagramBlock>();

  /**
   * Property locked
   * @readonly
   *
   * @description
   * Whether the article cannot be changed for now.
   *
   * @type {InputSignal<boolean>}
   */
  public readonly locked: InputSignal<boolean> = input<boolean>(false);

  /**
   * Property editRequested
   * @readonly
   *
   * @description
   * Asks for the dialog on this diagram.
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly editRequested: OutputEmitterRef<void> = output<void>();

  /**
   * Property openRequested
   * @readonly
   *
   * @description
   * Asks to unfold the source, or to fold it.
   *
   * @type {OutputEmitterRef<boolean>}
   */
  public readonly openRequested: OutputEmitterRef<boolean> = output<boolean>();

  /**
   * Property lineRequested
   * @readonly
   *
   * @description
   * Asks to select the line of an error in the source.
   *
   * @type {OutputEmitterRef<number>}
   */
  public readonly lineRequested: OutputEmitterRef<number> = output<number>();

  /**
   * Property near
   * @readonly
   *
   * @description
   * Whether the block is on the screen or close to it.
   *
   * @type {WritableSignal<boolean>}
   */
  private readonly near: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property diagram
   * @readonly
   *
   * @description
   * Source to draw: its fold and its place do not draw it again.
   *
   * @type {Signal<DiagramSource>}
   */
  private readonly diagram: Signal<DiagramSource> = computed<DiagramSource>(
    (): DiagramSource => ({ language: this.block().language, source: this.block().source }),
    {
      equal: (a: DiagramSource, b: DiagramSource): boolean =>
        a.language === b.language && a.source === b.source,
    },
  );

  /**
   * Property live
   * @readonly
   *
   * @description
   * Drawing that follows the source.
   *
   * @type {LiveDrawing}
   */
  protected readonly live: LiveDrawing = liveDrawing(this.diagram, this.near);

  /**
   * Property blank
   * @readonly
   *
   * @description
   * Whether the source is empty, as after the Markdown shortcut.
   *
   * @type {Signal<boolean>}
   */
  protected readonly blank: Signal<boolean> = computed<boolean>(
    (): boolean => !this.block().source.trim(),
  );

  /**
   * Property pending
   * @readonly
   *
   * @description
   * Whether a first drawing is on its way: its room is kept.
   *
   * @type {Signal<boolean>}
   */
  protected readonly pending: Signal<boolean> = computed<boolean>(
    (): boolean =>
      !this.blank() &&
      !this.live.picture() &&
      (this.live.state() === 'idle' || this.live.state() === 'waiting'),
  );

  /**
   * Property stale
   * @readonly
   *
   * @description
   * Whether the drawing on display is an earlier one, its code being broken or unread by the server.
   *
   * @type {Signal<boolean>}
   */
  protected readonly stale: Signal<boolean> = computed<boolean>(
    (): boolean => this.live.state() === 'broken' || this.live.state() === 'unreachable',
  );

  /**
   * Property undescribed
   * @readonly
   *
   * @description
   * Whether the drawing lacks the description that a publication asks for: only an architecture must have one.
   *
   * @type {Signal<boolean>}
   */
  protected readonly undescribed: Signal<boolean> = computed<boolean>((): boolean => {
    const picture: DiagramPicture | null = this.live.picture();
    return (
      this.live.state() === 'drawn' &&
      picture?.kind === 'architecture' &&
      !picture.diagram.description
    );
  });

  /**
   * Property description
   * @readonly
   *
   * @description
   * Description of the drawing by its author, empty without one.
   *
   * @type {Signal<string>}
   */
  protected readonly description: Signal<string> = computed<string>((): string => {
    const picture: DiagramPicture | null = this.live.picture();
    if (!picture) return '';
    return picture.kind === 'architecture'
      ? picture.diagram.description
      : picture.image.description;
  });

  /**
   * Property unfoldLabel
   * @readonly
   *
   * @description
   * Name of the button that shows the whole source.
   *
   * @type {Signal<string>}
   */
  protected readonly unfoldLabel: Signal<string> = computed<string>(
    (): string =>
      $localize`:@@admin.article.diagram.unfold:Voir les ${this.block().lines}:count: lignes`,
  );

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Language of the administration.
   *
   * @type {string}
   */
  protected readonly locale: string = inject<string>(LOCALE_ID);

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Icons of the fold and of the states.
   */
  protected readonly icons: {
    readonly unfold: typeof lucideChevronDown;
    readonly fold: typeof lucideChevronUp;
    readonly busy: typeof lucideLoaderCircle;
    readonly warning: typeof lucideTriangleAlert;
  } = {
    unfold: lucideChevronDown,
    fold: lucideChevronUp,
    busy: lucideLoaderCircle,
    warning: lucideTriangleAlert,
  } as const;
  // #endregion

  // #region Constructor
  /**
   * Constructor
   *
   * @description
   * Follows the distance of the block to the screen; a browser that cannot tell it draws at once.
   */
  public constructor() {
    const host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const lifetime: DestroyRef = inject<DestroyRef>(DestroyRef);
    afterNextRender((): void => {
      if (typeof IntersectionObserver === 'undefined') {
        this.near.set(true);
        return;
      }
      const observer: IntersectionObserver = new IntersectionObserver(
        (entries: IntersectionObserverEntry[]): void =>
          this.near.set(entries.at(-1)?.isIntersecting ?? false),
        { rootMargin: NEAR },
      );
      observer.observe(host);
      lifetime.onDestroy((): void => observer.disconnect());
    });
  }
  // #endregion
}

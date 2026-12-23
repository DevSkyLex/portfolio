import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChild,
  type ElementRef,
  type InputSignal,
  type OutputEmitterRef,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  lucideChevronDown,
  lucideChevronLeft,
  lucideChevronRight,
  lucideChevronUp,
  lucideRefreshCw,
  lucideZoomIn,
  lucideZoomOut,
} from '@ng-icons/lucide';
import { ButtonDirective } from '@vfortin/ui';
import type { RenderedDiagram } from '@internal/content-web-ui/lib/article/components/article-diagram/utils/mermaid-renderer/mermaid-renderer.utils';

type Direction = 'up' | 'left' | 'right' | 'down';

const MIN_ZOOM: number = 0.25;
const MAX_ZOOM: number = 4;
const ZOOM_STEP: number = 1.25;

/** Smallest scale of a fitted diagram: its 15px labels still read at 10px. */
const MIN_FIT: number = 2 / 3;

/** Room for the drawing inside the frame, once the insets are taken off. */
interface DiagramRoom {
  readonly width: number;
  readonly height: number;
}

/** The axes where the drawing itself exceeds the frame. */
interface DiagramOverflow {
  readonly wide: boolean;
  readonly tall: boolean;
}

interface PanControl {
  readonly direction: Direction;
  readonly label: string;
  readonly icon: string;
  readonly x: number;
  readonly y: number;
}

/**
 * Shows a diagram in a keyboard-scrollable frame, with its controls in a row under the drawing.
 *
 * The diagram opens, and returns after a reset, at the scale that fits the frame: never above its own size
 * nor below `MIN_FIT`, where the frame scrolls instead. The fit follows the frame and the theme until the
 * reader zooms; the chosen scale then stays until the reset. The arrows only stand where the drawing
 * exceeds the frame, and never on touch, where a finger scrolls it.
 */
@Component({
  selector: 'content-article-diagram-viewport',
  imports: [ButtonDirective, NgIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The frame height follows the window (svh), which no resize of the frame itself reports.
  host: { class: 'block min-w-0', '(window:resize)': 'fitFrame()' },
  template: `
    <figure
      class="m-0 w-full overflow-hidden rounded-xl border border-border bg-surface-raised [--diagram-inset:0.5rem] sm:[--diagram-inset:1.75rem]"
      [style.--diagram-height]="fittedHeight() + 'px'"
    >
      <div
        #viewport
        class="min-h-40 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset motion-safe:scroll-smooth"
        [class]="
          expanded()
            ? 'h-svh max-h-[min(72svh,50rem)]'
            : 'h-[calc(var(--diagram-height)+2*var(--diagram-inset))] max-h-[min(70svh,36rem)]'
        "
        [class.overflow-x-auto]="overflow().wide"
        [class.overflow-x-hidden]="!overflow().wide"
        [class.overflow-y-auto]="overflow().tall"
        [class.overflow-y-hidden]="!overflow().tall"
        role="region"
        [attr.aria-label]="description()"
        [attr.tabindex]="canPan() ? 0 : null"
        (scroll)="measure()"
      >
        <div
          #canvas
          class="grid min-h-full w-max min-w-full place-items-center p-(--diagram-inset)"
        >
          <img
            class="block max-w-none"
            [src]="image().url"
            [width]="image().width"
            [height]="image().height"
            [style.width.px]="image().width * scale()"
            [style.height.px]="image().height * scale()"
            [alt]="description()"
            draggable="false"
            (error)="imageFailed.emit()"
          />
        </div>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-1 border-t border-border p-1">
        <div
          class="flex flex-wrap items-center gap-0.5"
          role="group"
          aria-label="Commandes du schéma"
          i18n-aria-label="@@project.diagram.pan.group"
        >
          <button
            uiBtn
            type="button"
            variant="ghost"
            size="icon-sm"
            class="pointer-coarse:size-10"
            aria-label="Zoom arrière"
            i18n-aria-label="@@project.diagram.zoom.out"
            [attr.aria-disabled]="scale() <= minZoom"
            (click)="zoom(1 / zoomStep)"
          >
            <ng-icon [svg]="zoomOutIcon" size="16" aria-hidden="true" />
          </button>
          <button
            uiBtn
            type="button"
            variant="ghost"
            size="icon-sm"
            class="pointer-coarse:size-10"
            aria-label="Zoom avant"
            i18n-aria-label="@@project.diagram.zoom.in"
            [attr.aria-disabled]="scale() >= maxZoom"
            (click)="zoom(zoomStep)"
          >
            <ng-icon [svg]="zoomInIcon" size="16" aria-hidden="true" />
          </button>
          <button
            uiBtn
            type="button"
            variant="ghost"
            size="icon-sm"
            class="pointer-coarse:size-10"
            aria-label="Réinitialiser la vue"
            i18n-aria-label="@@project.diagram.zoom.reset"
            (click)="reset()"
          >
            <ng-icon [svg]="resetIcon" size="16" aria-hidden="true" />
          </button>
          @for (control of panControls(); track control.direction) {
            <button
              uiBtn
              type="button"
              variant="ghost"
              size="icon-sm"
              class="pointer-coarse:hidden"
              [attr.aria-label]="control.label"
              [attr.aria-disabled]="!directions()[control.direction]"
              (click)="pan(control)"
            >
              <ng-icon [svg]="control.icon" size="16" aria-hidden="true" />
            </button>
          }
        </div>
        <div class="flex items-center gap-0.5">
          <ng-content />
        </div>
      </div>
    </figure>
  `,
})
export class ArticleDiagramViewportComponent {
  public readonly image: InputSignal<RenderedDiagram> = input.required<RenderedDiagram>();
  public readonly description: InputSignal<string> = input.required<string>();
  public readonly expanded: InputSignal<boolean> = input(false);
  public readonly imageFailed: OutputEmitterRef<void> = output<void>();

  protected readonly minZoom: number = MIN_ZOOM;
  protected readonly maxZoom: number = MAX_ZOOM;
  protected readonly zoomStep: number = ZOOM_STEP;
  protected readonly zoomInIcon: string = lucideZoomIn;
  protected readonly zoomOutIcon: string = lucideZoomOut;
  protected readonly resetIcon: string = lucideRefreshCw;
  /** Scale the reader chose, `null` while the diagram follows its fit. */
  private readonly chosenScale: WritableSignal<number | null> = signal(null);
  private readonly room: WritableSignal<DiagramRoom> = signal(
    { width: 0, height: 0 },
    {
      equal: (a: DiagramRoom, b: DiagramRoom): boolean =>
        a.width === b.width && a.height === b.height,
    },
  );
  /**
   * The whole drawing when it stays readable, else its width alone: a tall one then scrolls down at the
   * size of its width instead of shrinking for nothing.
   */
  private readonly fit: Signal<number> = computed((): number => {
    const { width, height }: RenderedDiagram = this.image();
    const room: DiagramRoom = this.room();
    if (room.width <= 0) return 1;
    const wide: number = Math.min(1, Math.max(MIN_FIT, room.width / width));
    const whole: number = Math.min(wide, room.height / height);
    return whole >= MIN_FIT ? whole : wide;
  });
  protected readonly scale: Signal<number> = computed(
    (): number => this.chosenScale() ?? this.fit(),
  );
  /** Height of the fitted drawing: the frame keeps it while the reader zooms. */
  protected readonly fittedHeight: Signal<number> = computed((): number =>
    Math.ceil(this.image().height * this.fit()),
  );
  /**
   * Computed rather than left to `overflow: auto`: where scrollbars take room, the one of an axis would
   * cover the end of the other and bring a second scrollbar for the width of the first.
   */
  protected readonly overflow: Signal<DiagramOverflow> = computed((): DiagramOverflow => {
    const { width, height }: RenderedDiagram = this.image();
    const room: DiagramRoom = this.room();
    const scale: number = this.scale();
    const visible: number = this.expanded()
      ? room.height
      : Math.min(room.height, this.fittedHeight());
    return { wide: width * scale > room.width + 1, tall: height * scale > visible + 1 };
  });
  protected readonly directions: WritableSignal<Readonly<Record<Direction, boolean>>> = signal({
    up: false,
    left: false,
    right: false,
    down: false,
  });
  protected readonly canPan: Signal<boolean> = computed(() =>
    Object.values(this.directions()).some(Boolean),
  );
  private readonly controls: readonly PanControl[] = [
    {
      direction: 'left',
      label: $localize`:@@project.diagram.pan.left:Vers la gauche`,
      icon: lucideChevronLeft,
      x: -1,
      y: 0,
    },
    {
      direction: 'right',
      label: $localize`:@@project.diagram.pan.right:Vers la droite`,
      icon: lucideChevronRight,
      x: 1,
      y: 0,
    },
    {
      direction: 'up',
      label: $localize`:@@project.diagram.pan.up:Vers le haut`,
      icon: lucideChevronUp,
      x: 0,
      y: -1,
    },
    {
      direction: 'down',
      label: $localize`:@@project.diagram.pan.down:Vers le bas`,
      icon: lucideChevronDown,
      x: 0,
      y: 1,
    },
  ];
  /** The arrows of the axes where the drawing exceeds the frame. */
  protected readonly panControls: Signal<readonly PanControl[]> = computed(
    (): readonly PanControl[] => {
      const { up, left, right, down }: Readonly<Record<Direction, boolean>> = this.directions();
      return this.controls.filter((control: PanControl): boolean =>
        control.x === 0 ? up || down : left || right,
      );
    },
  );

  private readonly viewport: Signal<ElementRef<HTMLDivElement>> =
    viewChild.required<ElementRef<HTMLDivElement>>('viewport');
  private readonly canvas: Signal<ElementRef<HTMLDivElement>> =
    viewChild.required<ElementRef<HTMLDivElement>>('canvas');
  private readonly destroyRef: DestroyRef = inject<DestroyRef>(DestroyRef);
  private readonly injector: Injector = inject<Injector>(Injector);

  public constructor() {
    afterNextRender((): void => {
      this.fitFrame();
      if (typeof ResizeObserver === 'undefined') return;
      const observer: ResizeObserver = new ResizeObserver((): void => this.fitFrame());
      observer.observe(this.viewport().nativeElement);
      observer.observe(this.canvas().nativeElement);
      this.destroyRef.onDestroy((): void => observer.disconnect());
    });
  }

  /**
   * Reads the room for the drawing, then the directions left to pan. The width is the one of the frame
   * without its scrollbar: a fit that depended on it could show and hide it in turn.
   */
  protected fitFrame(): void {
    const viewport: HTMLDivElement = this.viewport().nativeElement;
    const inset: number =
      2 * (Number.parseFloat(getComputedStyle(this.canvas().nativeElement).paddingLeft) || 0);
    this.room.set({
      width: viewport.offsetWidth - inset,
      height: (Number.parseFloat(getComputedStyle(viewport).maxHeight) || Infinity) - inset,
    });
    this.measure();
  }

  /** A one-pixel tolerance absorbs fractional offsets at the edges. */
  protected measure(): void {
    const { scrollLeft, scrollTop, scrollWidth, scrollHeight, clientWidth, clientHeight } =
      this.viewport().nativeElement;
    const { wide, tall }: DiagramOverflow = this.overflow();
    this.directions.set({
      up: tall && scrollTop > 1,
      left: wide && scrollLeft > 1,
      right: wide && scrollLeft < scrollWidth - clientWidth - 1,
      down: tall && scrollTop < scrollHeight - clientHeight - 1,
    });
  }

  protected pan(control: PanControl): void {
    if (!this.directions()[control.direction]) return;
    const viewport: HTMLDivElement = this.viewport().nativeElement;
    viewport.scrollBy({
      left: Math.round(viewport.clientWidth * 0.55) * control.x,
      top: Math.round(viewport.clientHeight * 0.55) * control.y,
    });
  }

  /** Keeps the same part of the canvas centred when its scrollable dimensions change. */
  protected zoom(factor: number): void {
    const next: number = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this.scale() * factor));
    if (next === this.scale()) return;
    const viewport: HTMLDivElement = this.viewport().nativeElement;
    const x: number = (viewport.scrollLeft + viewport.clientWidth / 2) / viewport.scrollWidth;
    const y: number = (viewport.scrollTop + viewport.clientHeight / 2) / viewport.scrollHeight;
    this.chosenScale.set(next);
    afterNextRender(
      (): void => {
        viewport.scrollTo({
          left: x * viewport.scrollWidth - viewport.clientWidth / 2,
          top: y * viewport.scrollHeight - viewport.clientHeight / 2,
          behavior: 'instant',
        });
        this.measure();
      },
      { injector: this.injector },
    );
  }

  /** Back to the fit, which the next resizes follow again. */
  protected reset(): void {
    this.chosenScale.set(null);
    this.viewport().nativeElement.scrollTo({ left: 0, top: 0, behavior: 'instant' });
  }
}

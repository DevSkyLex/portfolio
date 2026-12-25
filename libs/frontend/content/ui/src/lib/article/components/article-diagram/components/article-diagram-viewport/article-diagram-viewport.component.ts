import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  Injector,
  input,
  signal,
  viewChild,
  type ElementRef,
  type InputSignal,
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
import { bindPunctuation, ButtonDirective } from '@vfortin/ui';
import { ENLARGED_FRAME_CLASSES } from '@internal/content-web-ui/lib/article/components/article-diagram/constants/enlarged-diagram.constants';
import type { DiagramSize } from '@internal/content-web-ui/lib/article/components/article-diagram/models/diagram-size/diagram-size.interface';
import { ARTICLE_TYPOGRAPHY } from '@internal/content-web-ui/lib/article/constants/article-typography.constants';

type Direction = 'up' | 'left' | 'right' | 'down';

const MIN_ZOOM: number = 0.25;
const MAX_ZOOM: number = 4;
const ZOOM_STEP: number = 1.25;

/** Smallest scale of a fitted diagram, unless its consumer says otherwise: 15px labels still read at 10px. */
const MIN_FIT: number = 2 / 3;

/** Smallest scale at which an enlarged diagram shows its whole width: 15px labels still read at 11px. */
const MIN_ENLARGED_FIT: number = 0.75;

/** Largest scale at which an enlarged diagram opens. */
const MAX_ENLARGED_FIT: number = 2;

/** Room for the drawing inside the frame, once the insets are taken off, in the unit of `DiagramSize`. */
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
 * Shows a drawing in a keyboard-scrollable frame, with its controls in a row under it. The projected drawing
 * fills a box of its own size, whose `1em` is 16 px of the drawing at the current scale: an image fills the
 * box, and HTML that measures itself in `em` follows the zoom with sharp text. Elements marked `diagramAction`
 * stand at the end of the row.
 *
 * The drawing opens, and returns after a reset, at the scale that fits the frame: never above its own size
 * nor below `minFit`, where the frame scrolls instead. An `expanded` viewer fills the window: it opens the
 * drawing whole, up to twice its own size, and one too large for the window at its own size, unless a scale
 * that stays readable shows its whole width. The fit follows the frame and the text size until the reader zooms;
 * the chosen scale then stays until the reset. Where the drawing exceeds the frame, the mouse drags it and the
 * arrows stand; never on touch, where a finger scrolls it. The stylesheet computes the same fit as the script,
 * so that a drawing sent by the server does not move when the script arrives.
 */
@Component({
  selector: 'content-article-diagram-viewport',
  imports: [ButtonDirective, NgIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The frame height follows the window (svh), which no resize of the frame itself reports.
  host: { class: 'block min-w-0', '(window:resize)': 'fitFrame()' },
  template: `
    <figure
      class="m-0 flex w-full flex-col gap-3 print:break-inside-avoid"
      [style.--columns]="size().width / 16"
      [style.--rows]="size().height / 16"
      [style.--floor]="minFit() + 'rem'"
    >
      <div
        class="frame overflow-hidden border-border bg-surface-raised"
        [class]="
          expanded()
            ? enlargedClasses
            : 'rounded-xl border [--diagram-inset:0.5rem] [--diagram-room:min(70svh,36rem)] sm:[--diagram-inset:1.75rem]'
        "
        data-slot="diagram-frame"
      >
        <div
          #viewport
          class="max-h-(--diagram-room) min-h-40 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset motion-safe:scroll-smooth print:h-auto print:max-h-none print:min-h-0 print:overflow-hidden"
          [class]="expanded() ? 'h-dvh' : 'h-[calc(var(--fit)*var(--rows)+2*var(--diagram-inset))]'"
          [class.overflow-x-auto]="overflow().wide"
          [class.overflow-x-hidden]="!overflow().wide"
          [class.overflow-y-auto]="overflow().tall"
          [class.overflow-y-hidden]="!overflow().tall"
          role="region"
          [attr.aria-label]="caption() || description()"
          [attr.tabindex]="canPan() ? 0 : null"
          (scroll)="measure()"
        >
          <div
            #canvas
            class="grid min-h-full w-max min-w-full place-items-center p-(--diagram-inset) print:w-full"
            [class.cursor-grab]="canPan() && !dragged()"
            [class.cursor-grabbing]="dragged()"
            [class.select-none]="canPan()"
            (pointerdown)="drag($event)"
          >
            <div
              class="relative h-[calc(1em*var(--rows))] w-[calc(1em*var(--columns))] print:text-(length:--paper)!"
              [style.font-size]="unit()"
              data-slot="diagram-drawing"
            >
              <ng-content />
            </div>
          </div>
        </div>
        <div
          class="flex flex-wrap items-center justify-between gap-1 border-t border-border p-1 print:hidden"
        >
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
            <ng-content select="[diagramAction]" />
          </div>
        </div>
      </div>
      @if (caption(); as text) {
        <figcaption [class]="captionClass">{{ bind(text) }}</figcaption>
      }
    </figure>
  `,
  // The fit of the script, in CSS: the drawing whole if it stays above the floor, else at the width of the frame. A
  // condition is a product by a large number, held between nothing and that width.
  styles: `
    .frame {
      container-type: inline-size;
      --wide: clamp(var(--floor), (100cqi - 2 * var(--diagram-inset)) / var(--columns), 1rem);
      --whole: ((var(--diagram-room) - 2 * var(--diagram-inset)) / var(--rows));
      --fit: max(
        min(var(--wide), var(--whole)),
        clamp(0rem, (var(--floor) - var(--whole)) * 9999, var(--wide))
      );
      --paper: min(1rem, (100cqi - 2 * var(--diagram-inset)) / var(--columns), 22cm / var(--rows));
    }
  `,
})
export class ArticleDiagramViewportComponent {
  public readonly size: InputSignal<DiagramSize> = input.required<DiagramSize>();
  /** Accessible name of the scrollable frame without a caption, which tells two diagrams of a page apart. */
  public readonly description: InputSignal<string> = input.required<string>();
  /** Text shown under the frame, none when empty. */
  public readonly caption: InputSignal<string> = input<string>('');
  public readonly minFit: InputSignal<number> = input<number>(MIN_FIT);
  public readonly expanded: InputSignal<boolean> = input(false);

  protected readonly minZoom: number = MIN_ZOOM;
  protected readonly maxZoom: number = MAX_ZOOM;
  protected readonly zoomStep: number = ZOOM_STEP;
  protected readonly zoomInIcon: string = lucideZoomIn;
  protected readonly zoomOutIcon: string = lucideZoomOut;
  protected readonly resetIcon: string = lucideRefreshCw;
  protected readonly captionClass: string = ARTICLE_TYPOGRAPHY.caption;
  protected readonly enlargedClasses: string = ENLARGED_FRAME_CLASSES;
  protected readonly bind: typeof bindPunctuation = bindPunctuation;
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
    const { width, height }: DiagramSize = this.size();
    const room: DiagramRoom = this.room();
    if (room.width <= 0) return 1;
    if (this.expanded()) {
      const largest: number = Math.min(room.width / width, room.height / height);
      const reduced: boolean = largest < 1 && room.width < width && largest >= MIN_ENLARGED_FIT;
      return reduced ? largest : Math.min(MAX_ENLARGED_FIT, Math.max(1, largest));
    }
    const floor: number = this.minFit();
    const wide: number = Math.min(1, Math.max(floor, room.width / width));
    const whole: number = Math.min(wide, room.height / height);
    return whole >= floor ? whole : wide;
  });
  protected readonly scale: Signal<number> = computed(
    (): number => this.chosenScale() ?? this.fit(),
  );
  /** Text size of the drawing: the fit of the stylesheet until the frame is measured. */
  protected readonly unit: Signal<string> = computed((): string =>
    this.room().width > 0 ? `${this.scale()}rem` : 'var(--fit)',
  );
  /**
   * Computed rather than left to `overflow: auto`: where scrollbars take room, the one of an axis would
   * cover the end of the other and bring a second scrollbar for the width of the first.
   */
  protected readonly overflow: Signal<DiagramOverflow> = computed((): DiagramOverflow => {
    const { width, height }: DiagramSize = this.size();
    const room: DiagramRoom = this.room();
    const scale: number = this.scale();
    const visible: number = this.expanded()
      ? room.height
      : // The frame keeps the height of the fitted drawing while the reader zooms.
        Math.min(room.height, height * this.fit());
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
  /** Whether the mouse holds the drawing. */
  protected readonly dragged: WritableSignal<boolean> = signal(false);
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
    const maxHeight: number =
      Number.parseFloat(getComputedStyle(viewport).maxHeight) || Number.POSITIVE_INFINITY;
    // One pixel of the drawing at the text size of the reader (D60).
    const pixel: number =
      (Number.parseFloat(getComputedStyle(viewport.ownerDocument.documentElement).fontSize) || 16) /
      16;
    this.room.set({
      width: (viewport.offsetWidth - inset) / pixel,
      height: (maxHeight - inset) / pixel,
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

  /**
   * Moves the drawing with the mouse that holds it, even past the edge of the frame. The listener stands on
   * the canvas, so that a press on a scrollbar still scrolls; a finger or a pen scrolls the frame by itself.
   */
  protected drag(event: PointerEvent): void {
    if (event.pointerType !== 'mouse' || event.button !== 0 || !this.canPan()) return;
    const viewport: HTMLDivElement = this.viewport().nativeElement;
    const canvas: HTMLDivElement = this.canvas().nativeElement;
    let x: number = event.clientX;
    let y: number = event.clientY;
    // Offsets that the mouse asks for, which may pass an edge, then those that the frame has.
    let left: number = viewport.scrollLeft;
    let top: number = viewport.scrollTop;
    let shown: { readonly left: number; readonly top: number } = { left, top };
    const held: AbortController = new AbortController();
    const release = (): void => {
      held.abort();
      this.dragged.set(false);
    };
    const move = ({ buttons, clientX, clientY }: PointerEvent): void => {
      // A release outside the window may never be reported: the next move comes with no button held.
      if (buttons === 0) {
        release();
        return;
      }
      // The wheel or the end of a glide may have scrolled the frame since the last move.
      left += viewport.scrollLeft - shown.left + x - clientX;
      top += viewport.scrollTop - shown.top + y - clientY;
      [x, y] = [clientX, clientY];
      // The scrollbar of an axis leaves a few pixels to scroll on the other, where the drawing fits.
      const { wide, tall }: DiagramOverflow = this.overflow();
      viewport.scrollTo({ ...(wide && { left }), ...(tall && { top }), behavior: 'instant' });
      shown = { left: viewport.scrollLeft, top: viewport.scrollTop };
    };
    canvas.setPointerCapture(event.pointerId);
    canvas.addEventListener('pointermove', move, { signal: held.signal });
    canvas.addEventListener('lostpointercapture', release, { signal: held.signal });
    this.dragged.set(true);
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

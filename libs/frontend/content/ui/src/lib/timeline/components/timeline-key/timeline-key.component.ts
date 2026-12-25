import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  input,
  signal,
  viewChild,
  type ElementRef,
  type InputSignal,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import type { ProjectImage } from '@vfortin/content-web-model';

/**
 * What rounds the corners between a line of 6 px and the plate, in pixels from the point where they meet, with
 * a foot under the plate. The one of a phone follows its side, which leans.
 */
const WELDS = {
  above: 'M-12 0A9 9 0 0 0 -3 -9H3A9 9 0 0 0 12 0V1H-12Z',
  below: 'M-12 0A9 9 0 0 1 -3 9H3A9 9 0 0 1 12 0V-1H-12Z',
  beside: 'M-6.97 -3A9 9 0 0 0 2.02 -11.5H4V12.5H0.69A9 9 0 0 0 -8.3 3Z',
} as const;

/**
 * Component TimelineKeyComponent
 * @class TimelineKeyComponent
 *
 * @description
 * Logo printed on a keycap, the object of the hero (D59), ringed by a plate in the ink of the graph, as thick as its lines.
 * Its corners with the lines that reach it are rounded: on its left on a phone, above and below on a wide page.
 * Every key is the same square: a picture of another shape is contained whole. The cap takes the colour
 * of the corner of the picture, and a light one under a transparent logo. A picture that does not load
 * leaves a blank cap. Decorative: the place names it.
 */
@Component({
  selector: 'content-timeline-key',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'relative block size-(--key) [-webkit-print-color-adjust:exact] [print-color-adjust:exact]',
    'aria-hidden': 'true',
  },
  template: `
    @for (tone of tones; track tone) {
      <span class="absolute inset-0" [class]="tone" [attr.data-light]="$last ? '' : null">
        <span class="plate absolute bg-current forced-colors:bg-[CanvasText]"></span>
        <svg
          class="absolute top-1/2 left-0 size-px overflow-visible fill-current @min-[72.5rem]:hidden"
        >
          <path [attr.d]="welds.beside" />
        </svg>
        <svg
          class="absolute -top-(--line) left-1/2 hidden size-px overflow-visible fill-current @min-[72.5rem]:block"
        >
          <path [attr.d]="welds.above" />
        </svg>
        <svg
          class="absolute top-full left-1/2 hidden size-px overflow-visible fill-current @min-[72.5rem]:block"
        >
          <path [attr.d]="welds.below" />
        </svg>
      </span>
    }
    <span class="cap absolute z-2 overflow-hidden bg-logo-face forced-color-adjust-none">
      <!-- The corner of the picture, enlarged over the whole cap. -->
      <img
        class="absolute top-0 left-0 size-[4000%] max-w-none"
        alt=""
        width="140"
        height="140"
        loading="lazy"
        decoding="async"
        [class.invisible]="failed()"
        [src]="logo().small ?? logo().src"
      />
      <span class="face absolute p-[3%]">
        <img
          #picture
          class="block size-full object-contain"
          alt=""
          width="140"
          height="140"
          loading="lazy"
          decoding="async"
          [class.invisible]="failed()"
          [src]="logo().small ?? logo().src"
          (error)="failed.set(true)"
        />
      </span>
      <span class="lift absolute inset-0 print:hidden"></span>
      <span class="dim absolute inset-0 print:hidden"></span>
      <span class="sides absolute inset-0 print:hidden"></span>
      <span class="face rim absolute"></span>
    </span>
  `,
  /* Tailwind has no class for the outline of the cap, its shades and its perspective. */
  styles: `
    .plate,
    .cap {
      mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 140 150' preserveAspectRatio='none'%3E%3Cpath d='M32 0H108C126 0 134 9 135 25L140 116C142 139 132 150 111 150H29C8 150-2 139 0 116L5 25C6 9 14 0 32 0Z'/%3E%3C/svg%3E")
        0 0 / 100% 100%;
    }
    .plate {
      inset: calc(var(--line) * -1) 0 0;
    }
    .cap {
      inset: 0 var(--line) var(--line);
      isolation: isolate;
    }
    .face {
      inset: 2% 5.5% 14%;
      border-radius: 19%;
      transform-origin: 50% 100%;
      transform: perspective(calc(var(--key) * 6.4)) rotateX(11deg);
    }
    /* A black cap is never as black as the page behind it, nor a white one as white. */
    .lift {
      background: rgb(50 50 50);
      mix-blend-mode: lighten;
    }
    .dim {
      background: rgb(244 244 244);
      mix-blend-mode: darken;
    }
    /* Around the face, taken off the colour of the cap: a black one shows its depth as much as a white one. */
    .sides {
      background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 140 150' preserveAspectRatio='none'%3E%3Cfilter id='b'%3E%3CfeGaussianBlur stdDeviation='1.2'/%3E%3C/filter%3E%3Cmask id='f'%3E%3Cpath fill='%23fff' d='M0 0H140V150H0Z'/%3E%3Cpath filter='url(%23b)' d='M34 5H106Q129 5 130 28L133 106Q133 129 109 129H31Q7 129 7 106L10 28Q11 5 34 5Z'/%3E%3C/mask%3E%3Cg mask='url(%23f)'%3E%3Cpath fill='%23242424' d='M0 150V141L30 112H110L140 141V150Z'/%3E%3Cpath fill='%23181818' d='M140 0V141L110 112V24L130 0Z'/%3E%3Cpath fill='%23101010' d='M0 0V141L30 112V24L10 0Z'/%3E%3C/g%3E%3C/svg%3E")
        0 0 / 100% 100%;
      mix-blend-mode: difference;
    }
    .rim {
      box-shadow:
        inset 0 1.5px 1px rgb(255 255 255 / 0.2),
        inset 0 -2px 4px rgb(0 0 0 / 0.1),
        inset 0 0 0 0.5px rgb(0 0 0 / 0.08);
    }
  `,
})
export class TimelineKeyComponent {
  // #region Properties
  public readonly logo: InputSignal<ProjectImage> = input.required<ProjectImage>();

  protected readonly welds: typeof WELDS = WELDS;

  /** The track under the ink of the lines, then the ink over it. */
  protected readonly tones: readonly string[] = [
    'z-0 text-border-control forced-colors:text-[CanvasText]',
    'z-2 text-(--stroke) forced-colors:hidden',
  ];

  /** Whether the picture is missing: the browser would draw its broken one on the cap. */
  protected readonly failed: WritableSignal<boolean> = signal<boolean>(false);

  private readonly picture: Signal<ElementRef<HTMLImageElement>> =
    viewChild.required<ElementRef<HTMLImageElement>>('picture');
  // #endregion

  // #region Constructor
  public constructor() {
    // On a prerendered page the error may come before the listener.
    afterNextRender({
      read: (): void => {
        const { complete, naturalWidth }: HTMLImageElement = this.picture().nativeElement;
        if (complete && naturalWidth === 0) this.failed.set(true);
      },
    });
  }
  // #endregion
}

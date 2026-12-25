import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';

/** One part of the graph, in pixels: its box, the middle of its line, and what fills the corner where it leaves another. */
interface Shape {
  readonly width: number;
  readonly height: number;
  readonly line: string;
  readonly weld: string;
}

/**
 * Shapes for lines of 6 px. Each slips away from an upright line, or back into it; its weld runs along both,
 * from the point where they part to a round corner between them.
 */
const SHAPES = {
  /** From the trunk, on the left, to the branch of a wide page, and back: 64 px between two keys of 140 px. */
  fork: {
    width: 204,
    height: 196,
    line: 'M0 0C0 102 204 94 204 196',
    weld: 'M0 0V46.75H3A5 5 0 0 1 11.97 43.7L14.34 41.87C5.36 30.18 0 16.54 0 0Z',
  },
  join: {
    width: 204,
    height: 196,
    line: 'M204 0C204 102 0 94 0 196',
    weld: 'M0 196V149.25H3A5 5 0 0 0 11.97 152.3L14.34 154.13C5.36 165.82 0 179.46 0 196Z',
  },
  /** The same two between the close lines of a phone. */
  shift: {
    width: 22,
    height: 64,
    line: 'M0 0C0 33 22 31 22 64',
    weld: 'M0 0V35.32H3A3 3 0 0 1 8.45 33.59L10.89 31.85C5.43 24.15 0 16.39 0 0Z',
  },
  unshift: {
    width: 22,
    height: 64,
    line: 'M22 0C22 33 0 31 0 64',
    weld: 'M0 64V28.68H3A3 3 0 0 0 8.45 30.41L10.89 32.15C5.43 39.85 0 47.61 0 64Z',
  },
  /** On a phone, from the trunk to the key beside it, then from the branch, which is closer to it. */
  part: {
    width: 54,
    height: 36,
    line: 'M0 0C0 24 14 36 42 36H54',
    weld: 'M0 0V33.18H3A4 4 0 0 1 9.48 30.05L11.35 27.7C3.78 21.71 0 12.47 0 0Z',
  },
  twig: {
    width: 32,
    height: 36,
    line: 'M0 0C0 24 6 36 18 36H32',
    weld: 'M0 0V38.18H3A3 3 0 0 1 7.79 35.77L9.58 33.36C3.19 28.63 0 17.5 0 0Z',
  },
  /** From the ring of an end, whose middle is its start, to the trunk under it, or over it. */
  leave: {
    width: 6,
    height: 20,
    line: 'M0 8V20',
    weld: 'M-5.89 12.7A5 5 0 0 1 -3 17.23H3A5 5 0 0 1 5.89 12.7L0 8Z',
  },
  arrive: {
    width: 6,
    height: 20,
    line: 'M0 0V12',
    weld: 'M-5.89 7.3A5 5 0 0 0 -3 2.77H3A5 5 0 0 0 5.89 7.3L0 12Z',
  },
} as const satisfies Record<string, Shape>;

/**
 * Component TimelineCurveComponent
 * @class TimelineCurveComponent
 *
 * @description
 * Curved part of a line of the graph and the corner where it leaves another, a pale track then the ink over it (`--stroke`), like
 * the rails. It has the size of its shape; its consumer places it on the middle of a line.
 */
@Component({
  selector: 'content-timeline-curve',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'absolute [-webkit-print-color-adjust:exact] [print-color-adjust:exact]',
    'aria-hidden': 'true',
    '[style.width.px]': 'part().width',
    '[style.height.px]': 'part().height',
  },
  template: `
    @for (tone of tones; track tone) {
      <svg
        class="absolute inset-0 size-full overflow-visible"
        [class]="tone"
        [attr.data-line]="$last ? '' : null"
      >
        <path
          class="fill-none stroke-(length:--line)"
          stroke-linecap="round"
          [attr.d]="part().line"
        />
        <path class="stroke-none" [attr.d]="part().weld" />
      </svg>
    }
  `,
})
export class TimelineCurveComponent {
  // #region Properties
  public readonly shape: InputSignal<keyof typeof SHAPES> = input.required<keyof typeof SHAPES>();

  protected readonly part: Signal<Shape> = computed<Shape>((): Shape => SHAPES[this.shape()]);

  /** The track, then the ink over it. */
  protected readonly tones: readonly string[] = [
    'z-0 fill-border-control stroke-border-control forced-colors:fill-[CanvasText] forced-colors:stroke-[CanvasText]',
    'z-1 fill-(--stroke) stroke-(--stroke) forced-colors:hidden',
  ];
  // #endregion
}

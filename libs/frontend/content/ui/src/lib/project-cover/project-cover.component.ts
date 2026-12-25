import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  viewChild,
  type InputSignal,
  type Signal,
} from '@angular/core';
import type { ProjectArticle, ProjectImage } from '@vfortin/content-web-model';
import { bindPunctuation, followTileMotion, type MovingTile } from '@vfortin/ui';
import { imageSrcset } from '@internal/content-web-ui/lib/article/utils/image-srcset/image-srcset.utils';

/**
 * Placement of the cover on its tile, chosen from its proportions. A picture goes past the bottom edge by
 * more than the 10 px it rises under the pointer.
 */
const PLACEMENTS = {
  /**
   * Landscape: enlarged so that the interface stays readable, it leaves through the right and the bottom.
   * From 600 px it is enlarged less: on a desktop the interface has the same scale on every tile.
   */
  corner:
    'top-[12%] left-[7%] min-h-[calc(88%+24px)] w-[169%] max-w-none rounded-tl-lg @min-[37.5rem]:w-[140%] @max-[31.25rem]:w-[210%]',
  /** Portrait: centred, leaves through the bottom. */
  phone: 'inset-x-0 top-[12%] mx-auto min-h-[calc(88%+24px)] w-[min(420px,72%)] rounded-t-xl',
} as const;

/** Light at the foot of the tile under the pointer, where its content leaves it visible. */
const GLOWS = {
  /** The window hides the foot but for its left corner. */
  corner: 'mask-[radial-gradient(110%_80%_at_20%_104%,var(--falloff))] group-hover:opacity-95',
  phone: 'mask-[radial-gradient(130%_75%_at_50%_104%,var(--falloff))] group-hover:opacity-90',
  /** Low enough to leave the last line of the words readable (4.5:1), in the smallest tile too. */
  words:
    'mask-[radial-gradient(120%_38%_at_50%_105%,var(--falloff))] group-hover:opacity-80 @max-[23.75rem]:mask-[radial-gradient(120%_24%_at_50%_103%,var(--falloff))]',
} as const;

/** Width that the embers rise in: beside a window, only the strip on its left shows them. */
const EMBERS_ROOM = {
  corner: 'w-[7%] [&>:nth-child(n+11)]:hidden',
  phone: 'w-full',
  words: 'w-full',
} as const;

/**
 * Embers that rise from the light: place across their room (%), size (px), time of a rise (s), how much of it is
 * already done when they show (s), sway (px) and height (cqw, for a tile of 56 cqw). Fixed, so that the server and the
 * browser draw the same.
 */
const EMBERS: readonly string[] = (
  [
    [5, 2.7, 4.6, 2.1, -6, 40],
    [47, 2.8, 3.0, 1.3, -5, 41],
    [90, 3.0, 2.7, 2.7, 6, 43],
    [33, 2.7, 2.7, 0.5, -4, 38],
    [76, 2.8, 3.0, 0.7, 11, 24],
    [24, 2.5, 3.2, 3.2, -8, 34],
    [66, 2.6, 2.7, 1.5, -10, 27],
    [13, 2.4, 4.7, 4.0, -7, 30],
    [55, 1.7, 3.4, 2.4, 5, 42],
    [96, 3.2, 3.2, 0.3, 4, 37],
    [42, 1.8, 3.1, 0.3, -11, 39],
    [81, 2.7, 3.6, 0.7, -10, 44],
    [28, 2.4, 4.8, 0.0, 4, 30],
    [69, 3.6, 3.9, 2.3, -6, 30],
    [17, 1.6, 3.9, 3.2, 5, 26],
    [57, 2.8, 3.1, 1.9, 11, 28],
  ] as const
).map(
  ([place, size, time, done, sway, height]): string =>
    `left:${place}%;width:${size}px;height:${size}px;animation-duration:${time}s;animation-delay:-${done}s;--sway:${sway}px;--rise:-${height}cqw`,
);

/**
 * Component ProjectCoverComponent
 * @class ProjectCoverComponent
 *
 * @description
 * 16:9 tile of a publication: the cover laid on it as a window, the phone capture in front on a wide
 * card, or the first words of the lead when there is no picture (D59). The pictures are decorative, since
 * the title of the card already names the publication. The ground of the tile has the grain of the first screen. The
 * colour of the logo (`--brand`), the one of the key left down there, lights the tile under the pointer: a glow at its
 * foot, from which embers rise behind the picture, and its edge, but only beside the place that the card gives for the
 * pointer (`--rim-x`, `--rim-y`), as strongly as it says (`--rim`, from 0 to 1). The host is only its place, which stays
 * still: the frame in it opens the first time that the tile comes into the window, and bends as the page scrolls until it
 * leaves it (`followTileMotion`).
 */
@Component({
  selector: 'content-project-cover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The ring of the link of the card stays on the place: the frame turns, and what it cuts would hide the ring.
  host: {
    class:
      '@container relative block aspect-video tile-motion rounded-2xl group-has-[a:focus-visible]:outline-2 group-has-[a:focus-visible]:outline-offset-4 group-has-[a:focus-visible]:outline-accent',
  },
  template: `
    <div #frame class="absolute inset-0 tile-frame" data-testid="tile-frame">
      <div class="absolute inset-0 tile-outline" data-testid="tile-outline">
        <div
          #ground
          class="absolute inset-0 overflow-clip rounded-2xl bg-surface-raised transition-colors duration-(--dur-pop) ease-orbit group-hover:bg-surface-selected motion-reduce:transition-none"
        >
          <div
            class="absolute inset-0 bg-brand opacity-0 transition-opacity duration-(--dur-wipe) ease-orbit motion-reduce:transition-none"
            [class]="glow()"
          ></div>
          <!-- In the ink of the theme: the grey of the first screen would be lost on a light tile and in the glow. -->
          <div class="absolute inset-0 grain"></div>
          <!-- Not displayed, the embers cost nothing; they fade out with the light before they stop. -->
          <div
            class="absolute inset-y-0 left-0 hidden opacity-0 transition-[opacity,display] transition-discrete duration-(--dur-wipe) ease-orbit motion-safe:group-hover:block motion-safe:group-hover:opacity-100 starting:motion-safe:group-hover:opacity-0"
            data-testid="tile-embers"
            [class]="room()"
          >
            @for (ember of embers; track $index) {
              <span
                class="absolute top-full animate-ember rounded-full bg-[color-mix(in_oklab,var(--brand)_65%,var(--fg))] shadow-[0_0_8px_1px_var(--brand)]"
                [style]="ember"
              ></span>
            }
          </div>
          <!-- The covers, or the words, step back together as the tile opens. -->
          <div class="absolute inset-0 tile-picture" data-testid="tile-picture">
            @if (project().cover; as cover) {
              <img
                class="absolute object-cover object-left-top shadow-shot transition-[translate] duration-(--dur-reveal) ease-orbit group-hover:-translate-y-2.5 motion-reduce:transition-none motion-reduce:group-hover:translate-none"
                [class]="placement()"
                [src]="cover.src"
                [attr.srcset]="srcset(cover)"
                [attr.sizes]="cover.small === null ? null : coverSizes()"
                [width]="cover.width"
                [height]="cover.height"
                alt=""
                loading="lazy"
                decoding="async"
              />
              @if (phone(); as capture) {
                <img
                  class="absolute top-[33%] right-[4%] h-auto w-[25%] rounded-[3.9cqw] shadow-device transition-[translate] duration-(--dur-reveal) ease-orbit group-hover:-translate-y-2.5 motion-reduce:transition-none motion-reduce:group-hover:translate-none @max-[31.25rem]:hidden"
                  [src]="capture.src"
                  [attr.srcset]="srcset(capture)"
                  [attr.sizes]="capture.small === null ? null : '180px'"
                  [width]="capture.width"
                  [height]="capture.height"
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              }
            } @else {
              <div class="relative flex h-full items-center px-10 @max-[31.25rem]:px-5">
                <p
                  class="line-clamp-6 text-d2-sm text-pretty text-fg-muted @max-[31.25rem]:text-[0.9375rem]/6 @max-[18.75rem]:line-clamp-4"
                >
                  <span class="text-fg">{{ words().first }}</span
                  >{{ words().rest }}
                </p>
              </div>
            }
          </div>
          <div class="absolute inset-0 edge-light rounded-[inherit]" data-testid="tile-edge"></div>
        </div>
      </div>
    </div>
  `,
})
export class ProjectCoverComponent {
  // #region Properties
  public readonly project: InputSignal<ProjectArticle> = input.required<ProjectArticle>();

  /** Tile of a card of the whole column rather than half of it. */
  public readonly wide: InputSignal<boolean> = input<boolean>(false);

  /** `sizes` of a landscape cover, for the layout of the consumer. */
  public readonly sizes: InputSignal<string> = input<string>('100vw');

  protected readonly landscape: Signal<boolean> = computed<boolean>((): boolean => {
    const cover: ProjectImage | null = this.project().cover;
    return cover !== null && cover.width >= cover.height;
  });

  /** A portrait cover has the same width in every layout, set by its placement. */
  protected readonly coverSizes: Signal<string> = computed<string>((): string =>
    this.landscape() ? this.sizes() : '(min-width: 640px) 420px, 66vw',
  );

  /** Phone capture, shown only where the cover leaves it room. */
  protected readonly phone: Signal<ProjectImage | null> = computed<ProjectImage | null>(
    (): ProjectImage | null =>
      this.wide() && this.landscape() ? (this.project().phone ?? null) : null,
  );

  protected readonly placement: Signal<string> = computed<string>((): string =>
    this.landscape() ? PLACEMENTS.corner : PLACEMENTS.phone,
  );

  /** What stands on the tile, and hides a part of its light. */
  private readonly content: Signal<keyof typeof GLOWS> = computed<keyof typeof GLOWS>(
    (): keyof typeof GLOWS => {
      if (!this.project().cover) return 'words';
      return this.landscape() ? 'corner' : 'phone';
    },
  );

  protected readonly glow: Signal<string> = computed<string>((): string => GLOWS[this.content()]);

  protected readonly room: Signal<string> = computed<string>(
    (): string => EMBERS_ROOM[this.content()],
  );

  protected readonly embers: readonly string[] = EMBERS;

  /** Lead of the project, cut after its first sentence. */
  protected readonly words: Signal<{ readonly first: string; readonly rest: string }> = computed<{
    readonly first: string;
    readonly rest: string;
  }>((): { readonly first: string; readonly rest: string } => {
    const text: string = bindPunctuation(this.project().lead || this.project().summary);
    const end: number = text.search(/[.!?](?=\s)/) + 1;
    return end > 0
      ? { first: text.slice(0, end), rest: text.slice(end) }
      : { first: text, rest: '' };
  });

  private readonly frame: Signal<ElementRef<HTMLElement>> =
    viewChild.required<ElementRef<HTMLElement>>('frame');

  private readonly ground: Signal<ElementRef<HTMLElement>> =
    viewChild.required<ElementRef<HTMLElement>>('ground');
  // #endregion

  // #region Constructor
  public constructor() {
    const place: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    followTileMotion((): MovingTile => ({
      name: this.project().slug,
      place,
      frame: this.frame().nativeElement,
      ground: this.ground().nativeElement,
    }));
  }
  // #endregion

  // #region Methods
  protected srcset(image: ProjectImage): string | null {
    return imageSrcset(image);
  }
  // #endregion
}

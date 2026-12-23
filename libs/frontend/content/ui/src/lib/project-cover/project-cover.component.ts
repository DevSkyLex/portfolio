import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';
import type { ProjectArticle, ProjectImage } from '@vfortin/content-web-model';
import { imageSrcset } from '@internal/content-web-ui/lib/article/utils/image-srcset/image-srcset.utils';

/**
 * Placement of the cover on its tile, chosen from its proportions and the width of the tile. A picture
 * goes past the bottom edge by the 10 px it rises under the pointer, and by 24 px where it also tilts.
 */
const PLACEMENTS = {
  /**
   * Landscape on a tile of half the column: enlarged so that the interface stays readable, it leaves
   * through the right and the bottom.
   */
  corner:
    'top-[12%] left-[7%] min-h-[calc(88%+10px)] w-[169%] max-w-none rounded-tl-lg @max-[500px]:w-[210%]',
  /** Landscape on a tile of the whole column, alone: centred, leaves through the bottom. */
  window:
    'top-16 left-[9%] h-[calc(100%-40px)] w-[82%] rounded-t-lg @min-[1100px]:top-24 @min-[1100px]:h-[calc(100%-72px)] @max-[700px]:top-[12%] @max-[700px]:left-[7%] @max-[700px]:h-auto @max-[700px]:min-h-[calc(88%+10px)] @max-[700px]:w-[169%] @max-[700px]:max-w-none @max-[500px]:w-[210%] @max-[700px]:rounded-tr-none',
  /** Landscape on a wide tile, with the phone capture in front of its right edge. */
  paired:
    'top-16 left-14 h-[calc(100%-40px)] w-[83%] rounded-t-lg @min-[1100px]:top-24 @min-[1100px]:h-[calc(100%-72px)] @max-[1000px]:left-10 @max-[700px]:top-[12%] @max-[700px]:left-[7%] @max-[700px]:h-auto @max-[700px]:min-h-[calc(88%+10px)] @max-[700px]:w-[169%] @max-[700px]:max-w-none @max-[500px]:w-[210%] @max-[700px]:rounded-tr-none',
  /** Portrait: centred, leaves through the bottom. */
  phone: 'inset-x-0 top-[12%] mx-auto min-h-[calc(88%+10px)] w-[min(420px,72%)] rounded-t-xl',
} as const;

/**
 * Component ProjectCoverComponent
 * @class ProjectCoverComponent
 *
 * @description
 * 16:9 tile of a publication: the cover laid on it as a window, the phone capture in front on a wide
 * tile, or the first words of the lead when there is no picture (D59). The pictures are decorative, since
 * the title under the tile already names the publication.
 */
@Component({
  selector: 'content-project-cover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      '@container relative block overflow-clip rounded-2xl bg-surface-raised transition-colors duration-(--dur-pop) ease-orbit motion-reduce:transition-none',
    '[class]': 'shape()',
  },
  template: `
    @if (project().cover; as cover) {
      <img
        class="absolute object-cover object-left-top shadow-shot transition-[translate] duration-(--dur-reveal) ease-orbit group-hover:-translate-y-2.5 motion-reduce:transition-none motion-reduce:group-hover:translate-none"
        [class]="placement()"
        [class.scroll-tilt]="wide() && landscape()"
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
          class="absolute top-47 right-11 h-auto w-75 rounded-[46px] shadow-device transition-[translate] duration-(--dur-reveal) ease-orbit group-hover:-translate-y-2.5 motion-reduce:transition-none motion-reduce:group-hover:translate-none @max-[1000px]:right-7 @max-[1000px]:w-58 @max-[1000px]:rounded-[36px] @max-[700px]:hidden @min-[1100px]:top-55"
          [src]="capture.src"
          [attr.srcset]="srcset(capture)"
          [attr.sizes]="capture.small === null ? null : '300px'"
          [width]="capture.width"
          [height]="capture.height"
          alt=""
          loading="lazy"
          decoding="async"
        />
      }
    } @else {
      <div class="flex h-full items-center px-14 @max-[1000px]:px-10 @max-[500px]:px-5">
        <p
          class="line-clamp-6 text-d2 text-pretty text-fg-muted @max-[1000px]:text-d2-sm @max-[500px]:text-[15px]/6 @max-[300px]:line-clamp-4"
        >
          <span class="text-fg">{{ words().first }}</span
          >{{ words().rest }}
        </p>
      </div>
    }
  `,
})
export class ProjectCoverComponent {
  // #region Properties
  public readonly project: InputSignal<ProjectArticle> = input.required<ProjectArticle>();

  /** Tile of the whole column rather than half of it. */
  public readonly wide: InputSignal<boolean> = input<boolean>(false);

  /** `sizes` of a landscape cover, for the layout of the consumer. */
  public readonly sizes: InputSignal<string> = input<string>('100vw');

  /** 16:9, but lower for words alone on the whole column, which would leave most of it empty. */
  protected readonly shape: Signal<string> = computed<string>((): string =>
    this.wide() && this.project().cover === null
      ? 'aspect-video @min-[700px]:aspect-[30/11]'
      : 'aspect-video',
  );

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

  protected readonly placement: Signal<string> = computed<string>((): string => {
    if (!this.landscape()) return PLACEMENTS.phone;
    if (!this.wide()) return PLACEMENTS.corner;
    return this.phone() ? PLACEMENTS.paired : PLACEMENTS.window;
  });

  /** Lead of the project, cut after its first sentence. */
  protected readonly words: Signal<{ readonly first: string; readonly rest: string }> = computed<{
    readonly first: string;
    readonly rest: string;
  }>((): { readonly first: string; readonly rest: string } => {
    const text: string = this.project().lead || this.project().summary;
    const end: number = text.search(/[.!?](?=\s)/) + 1;
    return end > 0
      ? { first: text.slice(0, end), rest: text.slice(end) }
      : { first: text, rest: '' };
  });
  // #endregion

  // #region Methods
  protected srcset(image: ProjectImage): string | null {
    return imageSrcset(image);
  }
  // #endregion
}

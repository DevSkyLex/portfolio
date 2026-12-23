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

/** Classes and `sizes` of the cover, chosen from its proportions and from the phone capture beside it. */
interface Placement {
  readonly classes: string;
  readonly sizes: string;
}

/** Tall enough to leave through the bottom of the panel, whatever the height of the words beside it. */
const BLEED: string =
  'min-h-[calc(100%+10px)] @min-[880px]/page:min-h-[calc(100%-38px)] @min-[1280px]/page:min-h-[calc(100%-46px)]';

/** Landscape: a window that leaves the panel through the right and the bottom. */
const WINDOW: Placement = {
  classes: `${BLEED} left-6 w-[700px] rounded-tl-lg @min-[640px]/page:left-10 @min-[640px]/page:w-[820px] @min-[880px]/page:left-0 @min-[1280px]/page:w-[900px]`,
  sizes: '(min-width: 1290px) 900px, (min-width: 650px) 820px, 700px',
};

/**
 * Landscape with a phone capture: from 640 px the window stops before the edge and the phone overhangs it.
 * Its height is the one of the window above, so that its interface stays as large.
 */
const PAIRED: Placement = {
  classes:
    'left-6 min-h-[calc(100%+10px)] w-[700px] rounded-tl-lg @min-[640px]/page:left-10 @min-[640px]/page:min-h-[max(820px/var(--ratio),100%)] @min-[640px]/page:w-[calc(100%-144px)] @min-[640px]/page:rounded-tr-lg @min-[880px]/page:left-0 @min-[880px]/page:w-[calc(100%-72px)] @min-[1280px]/page:min-h-[max(900px/var(--ratio),100%)] @min-[1280px]/page:w-[calc(100%-104px)]',
  sizes: WINDOW.sizes,
};

/** Portrait: centred, leaves through the bottom. */
const PORTRAIT: Placement = {
  classes: `${BLEED} inset-x-0 mx-auto w-[calc(100%-48px)] rounded-t-xl @min-[640px]/page:w-75 @min-[1280px]/page:w-86`,
  sizes: '(min-width: 1290px) 344px, (min-width: 650px) 300px, calc(100vw - 96px)',
};

/**
 * Component ArticleCoverComponent
 * @class ArticleCoverComponent
 *
 * @description
 * Pictures of an article in the panel of its header (D59): the cover under the text, or in the right half
 * from 880 px, and the phone capture in front of a landscape one from 640 px. They leave through the edges
 * of the panel, which clips them. They stand on the first screen: the cover loads first, and both keep
 * their alternative text. The layout reads the `page` container of the page.
 */
@Component({
  selector: 'content-article-cover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'relative block h-50 min-w-0 @min-[640px]/page:h-75 @min-[880px]/page:h-auto',
  },
  template: `
    @if (article().cover; as cover) {
      <img
        class="absolute top-0 h-auto max-w-none object-cover object-left-top shadow-shot @min-[880px]/page:top-12 @min-[1280px]/page:top-14"
        [class]="placement().classes"
        [style.--ratio]="cover.width / cover.height"
        [src]="cover.src"
        [attr.srcset]="srcset(cover)"
        [attr.sizes]="cover.small === null ? null : placement().sizes"
        [width]="cover.width"
        [height]="cover.height"
        [alt]="cover.alt"
        fetchpriority="high"
        decoding="async"
      />
      @if (phone(); as capture) {
        <img
          class="absolute top-18 right-12 hidden h-auto w-43 rounded-[28px] shadow-device @min-[640px]/page:block @min-[880px]/page:top-[150px] @min-[880px]/page:right-8 @min-[1280px]/page:right-12 @min-[1280px]/page:w-52 @min-[1280px]/page:rounded-[34px]"
          [src]="capture.src"
          [attr.srcset]="srcset(capture)"
          [attr.sizes]="capture.small === null ? null : '208px'"
          [width]="capture.width"
          [height]="capture.height"
          [alt]="capture.alt"
          loading="lazy"
          decoding="async"
        />
      }
    }
  `,
})
export class ArticleCoverComponent {
  // #region Properties
  public readonly article: InputSignal<ProjectArticle> = input.required<ProjectArticle>();

  protected readonly landscape: Signal<boolean> = computed<boolean>((): boolean => {
    const cover: ProjectImage | null = this.article().cover;
    return cover !== null && cover.width >= cover.height;
  });

  /** Phone capture, only in front of a landscape cover. */
  protected readonly phone: Signal<ProjectImage | null> = computed<ProjectImage | null>(
    (): ProjectImage | null => (this.landscape() ? (this.article().phone ?? null) : null),
  );

  protected readonly placement: Signal<Placement> = computed<Placement>((): Placement => {
    if (!this.landscape()) return PORTRAIT;
    return this.phone() ? PAIRED : WINDOW;
  });
  // #endregion

  // #region Methods
  protected srcset(image: ProjectImage): string | null {
    return imageSrcset(image);
  }
  // #endregion
}

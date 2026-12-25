import { ChangeDetectionStrategy, Component, input, type InputSignal } from '@angular/core';
import type { ArticleBlock, ProjectImage } from '@vfortin/content-web-model';
import { bindPunctuation, RevealDirective, StraightenDirective } from '@vfortin/ui';
import { ArticleArchitectureComponent } from '@internal/content-web-ui/lib/article/components/article-architecture/article-architecture.component';
import { ArticleCodeComponent } from '@internal/content-web-ui/lib/article/components/article-code/article-code.component';
import { ArticleDiagramComponent } from '@internal/content-web-ui/lib/article/components/article-diagram/article-diagram.component';
import { ArticleInlineComponent } from '@internal/content-web-ui/lib/article/components/article-inline/article-inline.component';
import { ArticleListComponent } from '@internal/content-web-ui/lib/article/components/article-list/article-list.component';
import { ArticleVideoComponent } from '@internal/content-web-ui/lib/article/components/article-video/article-video.component';
import { ARTICLE_TYPOGRAPHY } from '@internal/content-web-ui/lib/article/constants/article-typography.constants';
import { imageSrcset } from '@internal/content-web-ui/lib/article/utils/image-srcset/image-srcset.utils';

/**
 * Component ArticleBlocksComponent
 * @class ArticleBlocksComponent
 *
 * @description
 * Renders the top-level blocks of an article document (D40) with the classes of `ARTICLE_TYPOGRAPHY`,
 * without `innerHTML`. Every block carries `uiReveal` and the `reveal` classes, so the page reveals
 * them one by one; a picture or a video straightens instead (`uiStraighten`). The host is `display: contents`: the blocks join the parent's flow and gap.
 */
@Component({
  selector: 'content-article-blocks',
  imports: [
    ArticleArchitectureComponent,
    ArticleCodeComponent,
    ArticleDiagramComponent,
    ArticleInlineComponent,
    ArticleListComponent,
    ArticleVideoComponent,
    RevealDirective,
    StraightenDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: `@for (block of blocks(); track $index) {
    @switch (block.kind) {
      @case ('paragraph') {
        <p [class]="typography.paragraph + ' ' + reveal()" uiReveal>
          <content-article-inline [nodes]="block.content" />
        </p>
      }
      @case ('subheading') {
        <h3 [class]="typography.h3 + ' ' + reveal()" uiReveal>
          <content-article-inline [nodes]="block.content" />
        </h3>
      }
      @case ('list') {
        <content-article-list [class]="reveal()" [list]="block" uiReveal />
      }
      @case ('blockquote') {
        <blockquote [class]="typography.blockquote + ' ' + reveal()" uiReveal>
          @for (child of block.blocks; track $index) {
            @switch (child.kind) {
              @case ('paragraph') {
                <p><content-article-inline [nodes]="child.content" /></p>
              }
              @case ('list') {
                <content-article-list [list]="child" />
              }
            }
          }
        </blockquote>
      }
      @case ('code') {
        <content-article-code
          [class]="typography.codeFrame + ' ' + reveal()"
          [code]="block"
          uiReveal
        />
      }
      @case ('diagram') {
        <content-article-diagram [class]="reveal()" [source]="block.source" uiReveal />
      }
      @case ('architecture') {
        <content-article-architecture [class]="reveal()" [diagram]="block" uiReveal />
      }
      @case ('rule') {
        <hr [class]="typography.horizontalRule + ' ' + reveal()" uiReveal />
      }
      @case ('figure') {
        <figure [class]="typography.figure">
          <!-- One element for each file: the next article would otherwise get the one of this article, as straight as it was. -->
          @for (image of [block.image]; track image.src) {
            <img
              [class]="typography.image"
              [uiStraighten]="reveal() ? image.src : null"
              [src]="image.src"
              [attr.srcset]="srcset(image)"
              [attr.sizes]="image.small === null ? null : sizes"
              [width]="image.width"
              [height]="image.height"
              [alt]="image.alt"
              loading="lazy"
              decoding="async"
            />
          }
          @if (block.caption) {
            <figcaption [class]="typography.caption">{{ bind(block.caption) }}</figcaption>
          }
        </figure>
      }
      @case ('video') {
        <figure [class]="typography.figure">
          <!-- One player for each file too, not the one that the reader left playing. -->
          @for (video of [block.video]; track video.src) {
            <content-article-video [uiStraighten]="reveal() ? video.src : null" [video]="video" />
          }
          @if (block.caption) {
            <figcaption [class]="typography.caption">{{ bind(block.caption) }}</figcaption>
          }
        </figure>
      }
    }
  }`,
})
export class ArticleBlocksComponent {
  // #region Properties
  /**
   * Property blocks
   * @readonly
   *
   * @description
   * Top-level blocks to render, in document order.
   *
   * @type {InputSignal<readonly ArticleBlock[]>}
   */
  public readonly blocks: InputSignal<readonly ArticleBlock[]> =
    input.required<readonly ArticleBlock[]>();

  /**
   * Property reveal
   * @readonly
   *
   * @description
   * Classes of the one-time arrival of a block, which `uiReveal` holds back with `data-waiting`; empty for a static
   * rendering.
   *
   * @type {InputSignal<string>}
   */
  public readonly reveal: InputSignal<string> = input<string>('');

  /**
   * Property typography
   * @readonly
   *
   * @description
   * Classes of the article nodes, shared with the administrator editor.
   *
   * @type {typeof ARTICLE_TYPOGRAPHY}
   */
  protected readonly typography: typeof ARTICLE_TYPOGRAPHY = ARTICLE_TYPOGRAPHY;

  protected readonly bind: typeof bindPunctuation = bindPunctuation;

  /**
   * Property sizes
   * @readonly
   *
   * @description
   * Rendered width of a figure: the article column beside the table of contents (1200 px page column
   * minus the 220 px contents and the 64 px gap) from 1024 px, the viewport below.
   *
   * @type {string}
   */
  protected readonly sizes: string = '(min-width: 1024px) 916px, 100vw';
  // #endregion

  // #region Methods
  /**
   * Method srcset
   * @method srcset
   *
   * @description
   * Lists the renditions of a figure image.
   *
   * @param {ProjectImage} image - Figure image.
   *
   * @returns {string | null} `srcset` value, or `null` without a 960 px rendition.
   */
  protected srcset(image: ProjectImage): string | null {
    return imageSrcset(image);
  }

  // #endregion
}

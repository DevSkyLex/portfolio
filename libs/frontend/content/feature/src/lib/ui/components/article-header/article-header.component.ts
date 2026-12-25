import { ChangeDetectionStrategy, Component, input, type InputSignal } from '@angular/core';
import type { Params } from '@angular/router';
import type { SiteContentService } from '@vfortin/content-web-data-access';
import { ArticlePanelComponent, type ArticleFact } from '@vfortin/content-web-ui';
import { BackLinkComponent } from '@internal/content-web-feature/lib/ui/components/back-link/back-link.component';

/** Article as the content service gives it. */
type Publication = NonNullable<ReturnType<SiteContentService['publication']>>;

/**
 * Component ArticleHeaderComponent
 * @class ArticleHeaderComponent
 *
 * @description
 * Everything above the text of an article (D59): the way back to the list, then the panel that opens the
 * article, with its facts and its technologies. Its layout reads the `page` container of the page that holds it.
 */
@Component({
  selector: 'content-article-header',
  imports: [ArticlePanelComponent, BackLinkComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './article-header.component.html',
  host: { class: 'block' },
})
export class ArticleHeaderComponent {
  // #region Properties
  public readonly article: InputSignal<Publication> = input.required<Publication>();

  /** Text under the title. */
  public readonly lead: InputSignal<string> = input.required<string>();

  /** What the article is about, in the words a reader looks for. */
  public readonly facts: InputSignal<readonly ArticleFact[]> =
    input.required<readonly ArticleFact[]>();

  public readonly backLabel: InputSignal<string> = input.required<string>();

  public readonly backQueryParams: InputSignal<Params | null> = input<Params | null>(null);
  // #endregion
}

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';
import type { Params } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideSquareArrowOutUpRight } from '@ng-icons/lucide';
import type { SiteContentService } from '@vfortin/content-web-data-access';
import { ArticleCoverComponent, publicationTags } from '@vfortin/content-web-ui';
import { ButtonDirective } from '@vfortin/ui';
import { BackLinkComponent } from '@internal/content-web-feature/lib/ui/components/back-link/back-link.component';

/** Article as the content service gives it. */
type Publication = NonNullable<ReturnType<SiteContentService['publication']>>;

/** Characters of a title that hold on one line beside the picture, at the size of the page titles. */
const LINE_LENGTH: number = 14;

/** Classes that place the parts of the panel. */
interface Places {
  readonly panel: string;
  readonly text: string;
  readonly title: string;
  readonly lead: string;
  readonly site: string;
}

/** The words stand in the left half, beside the picture. */
const BESIDE: Places = {
  panel: '@min-[880px]/page:min-h-[420px] @min-[1280px]/page:min-h-[480px]',
  text: '@min-[880px]/page:pr-8 @min-[1280px]/page:pr-10',
  title: '',
  lead: '@min-[880px]/page:max-w-[27em] @min-[1120px]/page:mt-6 @min-[1120px]/page:max-w-[24em]',
  site: '',
};

/**
 * Without a picture the lead takes its place. The few pixels above it set its capitals at the height of
 * those of the title.
 */
const ALONE: Places = {
  panel: '',
  text: '@min-[880px]/page:col-span-full @min-[880px]/page:grid @min-[880px]/page:grid-cols-subgrid @min-[880px]/page:grid-rows-[auto_1fr] @min-[880px]/page:items-start @min-[880px]/page:justify-normal @min-[880px]/page:pr-12 @min-[1280px]/page:pr-14',
  title: '@min-[880px]/page:pr-10',
  lead: '@min-[880px]/page:col-start-2 @min-[880px]/page:row-span-2 @min-[880px]/page:row-start-1 @min-[880px]/page:mt-[3px] @min-[880px]/page:max-w-[27em]',
  site: '@min-[880px]/page:row-start-2 @min-[880px]/page:self-end @min-[880px]/page:justify-self-start',
};

/**
 * Component ArticleHeaderComponent
 * @class ArticleHeaderComponent
 *
 * @description
 * Everything above the text of an article (D59): one raised panel with the title, the lead, the link to
 * the live site and the pictures, then the facts and the technologies in one row. Its layout reads the
 * `page` container of the page that holds it.
 */
@Component({
  selector: 'content-article-header',
  imports: [ArticleCoverComponent, BackLinkComponent, ButtonDirective, NgIcon],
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
  public readonly facts: InputSignal<
    readonly { readonly label: string; readonly value: string }[]
  > = input.required<readonly { readonly label: string; readonly value: string }[]>();

  public readonly backLabel: InputSignal<string> = input.required<string>();

  public readonly backQueryParams: InputSignal<Params | null> = input<Params | null>(null);

  protected readonly places: Signal<Places> = computed<Places>((): Places =>
    this.article().cover ? BESIDE : ALONE,
  );

  /** A name takes the size of the page titles; a sentence keeps the step below, to hold on two lines. */
  protected readonly titleClasses: Signal<string> = computed<string>((): string =>
    this.article().title.length > LINE_LENGTH
      ? this.places().title
      : `${this.places().title} @min-[1120px]/page:text-hero`,
  );

  /** Names of the tags and technologies, as one line of text. */
  protected readonly techs: Signal<string> = computed<string>((): string => {
    const { taxonomy, techs } = this.article();
    return publicationTags(taxonomy.tags, techs)
      .map((term): string => term.label)
      .join(', ');
  });

  protected readonly externalIcon: typeof lucideSquareArrowOutUpRight = lucideSquareArrowOutUpRight;
  // #endregion
}

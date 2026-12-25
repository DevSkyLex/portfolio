import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideSquareArrowOutUpRight } from '@ng-icons/lucide';
import type { ArticleTerm, EditorialArticle } from '@vfortin/content-web-model';
import { ButtonDirective, TileDirective } from '@vfortin/ui';
import { ArticleCoverComponent } from '@internal/content-web-ui/lib/article-cover/article-cover.component';
import type { ArticleFact } from '@internal/content-web-ui/lib/article-panel/models/article-fact/article-fact.interface';
import { TechListComponent } from '@internal/content-web-ui/lib/tech/components/tech-list/tech-list.component';
import { publicationTags } from '@internal/content-web-ui/lib/tech/utils/publication-tags/publication-tags.utils';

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
  panel: '@min-[55rem]/page:min-h-[420px] @min-[80rem]/page:min-h-[480px]',
  text: '@min-[55rem]/page:pr-8 @min-[80rem]/page:pr-10',
  title: '',
  lead: '@min-[55rem]/page:max-w-[27em] @min-[70rem]/page:mt-6 @min-[70rem]/page:max-w-[24em]',
  site: '',
};

/**
 * Without a picture the lead takes its place. The few pixels above it set its capitals at the height of
 * those of the title.
 */
const ALONE: Places = {
  panel: '',
  text: '@min-[55rem]/page:col-span-full @min-[55rem]/page:grid @min-[55rem]/page:grid-cols-subgrid @min-[55rem]/page:grid-rows-[auto_1fr] @min-[55rem]/page:items-start @min-[55rem]/page:justify-normal @min-[55rem]/page:pr-12 @min-[80rem]/page:pr-14',
  title: '@min-[55rem]/page:pr-10',
  lead: '@min-[55rem]/page:col-start-2 @min-[55rem]/page:row-span-2 @min-[55rem]/page:row-start-1 @min-[55rem]/page:mt-[3px] @min-[55rem]/page:max-w-[27em]',
  site: '@min-[55rem]/page:row-start-2 @min-[55rem]/page:self-end @min-[55rem]/page:justify-self-start',
};

/**
 * Component ArticlePanelComponent
 * @class ArticlePanelComponent
 *
 * @description
 * What opens an article, on the site and in the preview of the administration (D59, D62): one panel on the
 * ground of the other tiles (`uiTile`) with the title, the lead, the link to the live site and the pictures,
 * then the facts and the technologies in one row. The page gives the words around them, since the preview
 * reads an article in the other language too. Its layout reads the `page` container of that page.
 */
@Component({
  selector: 'content-article-panel',
  imports: [ArticleCoverComponent, ButtonDirective, NgIcon, TechListComponent, TileDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './article-panel.component.html',
  host: { class: 'block' },
})
export class ArticlePanelComponent {
  // #region Properties
  public readonly article: InputSignal<EditorialArticle> = input.required<EditorialArticle>();

  /** Text under the title. */
  public readonly lead: InputSignal<string> = input.required<string>();

  /** What the article is about; the technologies follow. */
  public readonly facts: InputSignal<readonly ArticleFact[]> =
    input.required<readonly ArticleFact[]>();

  /** Text of the link to the live site. */
  public readonly visitLabel: InputSignal<string> = input.required<string>();

  /** Name of the technologies among the facts. */
  public readonly techsLabel: InputSignal<string> = input.required<string>();

  protected readonly places: Signal<Places> = computed<Places>((): Places =>
    this.article().cover ? BESIDE : ALONE,
  );

  /** A name takes the size of the page titles; a sentence keeps the step below, to hold on two lines. */
  protected readonly titleClasses: Signal<string> = computed<string>((): string =>
    this.article().title.length > LINE_LENGTH
      ? this.places().title
      : `${this.places().title} @min-[70rem]/page:text-hero`,
  );

  /**
   * From 640 to 960 px the facts share one row, each as wide as its words. One or two of them leave the rest of
   * the row to the last column, or the technologies under them would be as narrow as these words.
   */
  protected readonly factColumns: Signal<string> = computed<string>((): string =>
    this.facts().length > 2
      ? '@min-[40rem]/page:grid-cols-[fit-content(210px)_repeat(3,auto)]'
      : '@min-[40rem]/page:grid-cols-[fit-content(210px)_minmax(0,1fr)]',
  );

  /** The tags and the technologies of the article, each one once. */
  private readonly terms: Signal<readonly ArticleTerm[]> = computed<readonly ArticleTerm[]>(
    (): readonly ArticleTerm[] => {
      const { taxonomy, techs }: EditorialArticle = this.article();
      return publicationTags(taxonomy.tags, techs);
    },
  );

  protected readonly techs: Signal<readonly string[]> = computed<readonly string[]>(
    (): readonly string[] => this.terms().map(({ key }: ArticleTerm): string => key),
  );

  /** What the owner calls them: a tag may be missing from the catalogue. */
  protected readonly names: Signal<ReadonlyMap<string, string>> = computed<
    ReadonlyMap<string, string>
  >(
    (): ReadonlyMap<string, string> =>
      new Map<string, string>(
        this.terms().map(({ key, label }: ArticleTerm): [string, string] => [key, label]),
      ),
  );

  protected readonly externalIcon: typeof lucideSquareArrowOutUpRight = lucideSquareArrowOutUpRight;
  // #endregion
}

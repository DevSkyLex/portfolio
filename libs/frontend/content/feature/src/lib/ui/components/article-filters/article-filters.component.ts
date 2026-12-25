import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChild,
  type ElementRef,
  type InputSignal,
  type OutputEmitterRef,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideSearch, lucideSlidersHorizontal, lucideX } from '@ng-icons/lucide';
import { TechIconComponent } from '@vfortin/content-web-ui';
import {
  ButtonDirective,
  InputGroupAddonDirective,
  InputGroupButtonDirective,
  InputGroupDirective,
  InputGroupInputDirective,
  toggleValue,
  type DataTableFacetChange,
  type DataTableFacetView,
  type DataTableLabels,
  type DataTableState,
} from '@vfortin/ui';

/** Options listed at first, in the order that the page gives; the others wait for their button. */
const LISTED: number = 8;

/** Option of a filter, as it is drawn. */
type OptionView = DataTableFacetView['options'][number] & {
  /** Whether it stands in the list: one of the first, or chosen, or shown on request. */
  readonly listed: boolean;
};

/** Filter, as it is drawn. */
type FilterView = Omit<DataTableFacetView, 'options'> & {
  readonly options: readonly OptionView[];
  /** Options that the button at the foot of the list shows or puts away; no button for a single one. */
  readonly rest: number;
  readonly expanded: boolean;
  readonly selected: boolean;
};

/**
 * Component ArticleFiltersComponent
 * @class ArticleFiltersComponent
 *
 * @description
 * Search and filters of the articles, in a column beside them: every choice is one click away, shows how many
 * articles it keeps, and stays in its place once taken. A page too narrow for the column folds the same list under
 * « Filtrer » and leaves the choices already made in sight.
 */
@Component({
  selector: 'content-article-filters',
  imports: [
    ButtonDirective,
    InputGroupAddonDirective,
    InputGroupButtonDirective,
    InputGroupDirective,
    InputGroupInputDirective,
    NgIcon,
    TechIconComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './article-filters.component.html',
  host: { class: 'block' },
})
export class ArticleFiltersComponent {
  // #region Properties
  public readonly state: InputSignal<Pick<DataTableState, 'search' | 'facets'>> =
    input.required<Pick<DataTableState, 'search' | 'facets'>>();

  /** Filters with their counted options, the most useful options first. */
  public readonly facets: InputSignal<readonly DataTableFacetView[]> =
    input.required<readonly DataTableFacetView[]>();

  public readonly labels: InputSignal<DataTableLabels> = input.required<DataTableLabels>();

  /** Number of articles kept, in words. */
  public readonly result: InputSignal<string> = input.required<string>();

  /** Id of the list that the filters change. */
  public readonly controls: InputSignal<string> = input.required<string>();

  /** Id of the filter whose options are technologies, drawn with their logo. */
  public readonly pictured: InputSignal<string | null> = input<string | null>(null);

  public readonly searchChanged: OutputEmitterRef<string> = output<string>();
  public readonly facetChanged: OutputEmitterRef<DataTableFacetChange> =
    output<DataTableFacetChange>();
  public readonly resetRequested: OutputEmitterRef<void> = output<void>();

  /** Whether the list is unfolded on a narrow page; the column always shows it. */
  protected readonly open: WritableSignal<boolean> = signal<boolean>(false);

  /** Filters whose whole list is shown. */
  private readonly expanded: WritableSignal<ReadonlySet<string>> = signal<ReadonlySet<string>>(
    new Set<string>(),
  );

  protected readonly views: Signal<readonly FilterView[]> = computed<readonly FilterView[]>(
    (): readonly FilterView[] =>
      this.facets().map((facet: DataTableFacetView): FilterView => {
        const expanded: boolean = this.expanded().has(facet.id);
        const others: number = facet.options
          .slice(LISTED)
          .filter((option): boolean => !option.selected).length;
        const rest: number = others > 1 ? others : 0;
        return {
          ...facet,
          options: facet.options.map(
            (option: DataTableFacetView['options'][number], index: number): OptionView => ({
              ...option,
              listed: index < LISTED || option.selected || expanded || rest === 0,
            }),
          ),
          rest,
          expanded,
          selected: facet.options.some((option): boolean => option.selected),
        };
      }),
  );

  /** Choices made, the search left out: its text is in its field. */
  protected readonly chosen: Signal<number> = computed<number>((): number =>
    this.facets().reduce(
      (sum: number, facet: DataTableFacetView): number =>
        sum + facet.options.filter((option): boolean => option.selected).length,
      0,
    ),
  );

  protected readonly icons: {
    readonly filter: string;
    readonly remove: string;
    readonly search: string;
  } = { filter: lucideSlidersHorizontal, remove: lucideX, search: lucideSearch };

  private readonly field: Signal<ElementRef<HTMLInputElement>> =
    viewChild.required<ElementRef<HTMLInputElement>>('field');

  /** Takes the focus of a control that goes away: unlike the field, it opens no keyboard on a phone. */
  private readonly count: Signal<ElementRef<HTMLElement>> =
    viewChild.required<ElementRef<HTMLElement>>('count');

  private readonly injector: Injector = inject<Injector>(Injector);
  // #endregion

  // #region Methods
  protected onSearch(event: Event): void {
    this.searchChanged.emit((event.target as HTMLInputElement).value);
  }

  /** Empties the field and hands it the focus, the button going away with the text. */
  protected clearSearch(): void {
    this.field().nativeElement.focus();
    this.searchChanged.emit('');
  }

  protected reset(): void {
    this.count().nativeElement.focus();
    this.resetRequested.emit();
  }

  protected choose(facet: FilterView, value: string, box: EventTarget | null): void {
    const chosen: string[] = facet.options
      .filter((option): boolean => option.selected)
      .map((option): string => option.value);
    this.facetChanged.emit({ id: facet.id, values: toggleValue(chosen, value) });
    // Taken back, a choice may leave the page: past the first options, or in a folded list.
    afterNextRender(
      {
        read: (): void => {
          if (!(box as HTMLInputElement).getClientRects().length)
            this.count().nativeElement.focus();
        },
      },
      { injector: this.injector },
    );
  }

  protected expand(id: string): void {
    this.expanded.update((ids: ReadonlySet<string>): ReadonlySet<string> => {
      const next: Set<string> = new Set<string>(ids);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }
  // #endregion
}

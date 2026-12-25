import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
  output,
  viewChild,
  viewChildren,
  type ElementRef,
  type InputSignal,
  type InputSignalWithTransform,
  type OutputEmitterRef,
  type Signal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideSearch, lucideX } from '@ng-icons/lucide';
import { ButtonDirective } from '@internal/ui/lib/button/button.directive';
import { cn } from '@internal/ui/lib/class-names/class-names.utils';
import {
  InputGroupAddonDirective,
  InputGroupButtonDirective,
  InputGroupDirective,
  InputGroupInputDirective,
} from '@internal/ui/lib/input-group/input-group.directives';
import { DATA_TABLE_LABELS } from '@internal/ui/lib/data-table/constants/data-table-labels.constants';
import { DataTableFacetFilterComponent } from '@internal/ui/lib/data-table/components/data-table-facet-filter/data-table-facet-filter.component';
import type { DataTableActiveFilter } from '@internal/ui/lib/data-table/models/data-table/data-table-active-filter.interface';
import type { DataTableFacetView } from '@internal/ui/lib/data-table/models/data-table/data-table-facet-view.interface';
import type { DataTableLabels } from '@internal/ui/lib/data-table/models/data-table/data-table-labels.interface';
import type { DataTableState } from '@internal/ui/lib/data-table/models/data-table/data-table-state.interface';

/** Controlled facet update emitted by a filter menu or an active chip. */
export interface DataTableFacetChange {
  readonly id: string;
  readonly values: readonly string[];
}

/**
 * Search, multi-value facets and removable chips shared by tables and card collections. The chips and the
 * reset button, which also clears the search, stand in a second row open while a facet value is chosen;
 * a search without a facet is cleared in its field, by the same button in every browser (Firefox draws
 * none in a search field, the others one the keyboard cannot reach). Removing a chip or resetting takes
 * away the button that holds the focus: the bar moves it to the next chip, else to its first control.
 */
@Component({
  selector: 'ui-data-table-filter-bar',
  imports: [
    ButtonDirective,
    DataTableFacetFilterComponent,
    InputGroupAddonDirective,
    InputGroupButtonDirective,
    InputGroupDirective,
    InputGroupInputDirective,
    NgIcon,
  ],
  templateUrl: './data-table-filter-bar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents', 'data-slot': 'data-table-filter-bar' },
})
export class DataTableFilterBarComponent {
  public readonly state: InputSignal<Pick<DataTableState, 'search' | 'facets'>> =
    input.required<Pick<DataTableState, 'search' | 'facets'>>();
  public readonly facetViews: InputSignal<readonly DataTableFacetView[]> = input<
    readonly DataTableFacetView[]
  >([]);
  public readonly labels: InputSignal<DataTableLabels> = input<DataTableLabels>(DATA_TABLE_LABELS);
  public readonly searchable: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    true,
    { transform: booleanAttribute },
  );
  public readonly framed: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    true,
    { transform: booleanAttribute },
  );
  public readonly controls: InputSignal<string | undefined> = input<string>();

  public readonly searchChanged: OutputEmitterRef<string> = output<string>();
  public readonly facetChanged: OutputEmitterRef<DataTableFacetChange> =
    output<DataTableFacetChange>();
  public readonly resetRequested: OutputEmitterRef<void> = output<void>();

  protected readonly activeFilters: Signal<readonly DataTableActiveFilter[]> = computed(() =>
    this.facetViews().flatMap((facet) =>
      (this.state().facets[facet.id] ?? []).map((value) => ({
        facet: facet.id,
        facetLabel: facet.label,
        value,
        label: facet.options.find((option) => option.value === value)?.label ?? value,
      })),
    ),
  );
  protected readonly chipsShown: Signal<boolean> = computed<boolean>(
    (): boolean => this.activeFilters().length > 0,
  );
  protected readonly filterBarFrameClasses: Signal<string> = computed(() =>
    cn(
      'grid grid-rows-[0fr] transition-[grid-template-rows] duration-(--dur-roll) ease-orbit data-open:grid-rows-[1fr] motion-reduce:transition-none',
      !this.framed() && 'border-b border-border',
    ),
  );
  protected readonly filterBarClasses: Signal<string> = computed(() =>
    cn(
      'flex flex-wrap items-center gap-2',
      !this.framed() && 'min-h-11 border-t border-border px-6 py-1.5 @max-[40rem]:px-4',
    ),
  );
  protected readonly toolbarClasses: Signal<string> = computed(() =>
    cn(
      'flex flex-wrap items-center gap-2',
      !this.framed() && 'min-h-11 px-6 py-1.5 @max-[40rem]:px-4',
    ),
  );
  protected readonly icons: {
    readonly search: typeof lucideSearch;
    readonly remove: typeof lucideX;
  } = {
    search: lucideSearch,
    remove: lucideX,
  };

  private readonly searchInput: Signal<ElementRef<HTMLInputElement> | undefined> =
    viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private readonly facetFilters: Signal<readonly DataTableFacetFilterComponent[]> = viewChildren(
    DataTableFacetFilterComponent,
  );
  private readonly removeButtons: Signal<readonly ElementRef<HTMLButtonElement>[]> =
    viewChildren<ElementRef<HTMLButtonElement>>('removeButton');

  /**
   * Focuses the first filter button, else the search field: a button, unlike a field, opens no virtual
   * keyboard on a touch screen. The owner of the bar calls it when it resets the filters itself.
   */
  public focus(): void {
    const filter: DataTableFacetFilterComponent | undefined = this.facetFilters()[0];
    if (filter) filter.focus();
    else this.searchInput()?.nativeElement.focus();
  }

  /** Forwards the complete query while the owner decides how to store and apply it. */
  protected onSearch(event: Event): void {
    this.searchChanged.emit((event.target as HTMLInputElement).value);
  }

  /** Clears the query and hands the focus to the field, the button going away with the text. */
  protected clearSearch(): void {
    this.searchInput()?.nativeElement.focus();
    this.searchChanged.emit('');
  }

  /** Asks the owner to clear the search and every facet, the focus leaving the button first. */
  protected reset(): void {
    this.focus();
    this.resetRequested.emit();
  }

  /**
   * Removes one value while preserving the other selections of the same facet. The focus moves before
   * the owner drops the chip, whenever it does: to the next chip, else the previous one, else the
   * button of the emptied filter.
   */
  protected removeFilter(filter: DataTableActiveFilter, index: number): void {
    const buttons: readonly ElementRef<HTMLButtonElement>[] = this.removeButtons();
    const neighbour: ElementRef<HTMLButtonElement> | undefined =
      buttons[index + 1] ?? buttons[index - 1];
    if (neighbour) neighbour.nativeElement.focus();
    else
      this.facetFilters()
        .find((facet) => facet.facet().id === filter.facet)
        ?.focus();
    this.facetChanged.emit({
      id: filter.facet,
      values: (this.state().facets[filter.facet] ?? []).filter((value) => value !== filter.value),
    });
  }
}

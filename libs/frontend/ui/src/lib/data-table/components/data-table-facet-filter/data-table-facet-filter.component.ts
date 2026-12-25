import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  viewChild,
  type InputSignal,
  type OutputEmitterRef,
  type Signal,
} from '@angular/core';
import { ButtonDirective } from '@internal/ui/lib/button/button.directive';
import { cn } from '@internal/ui/lib/class-names/class-names.utils';
import { RenderIdService } from '@internal/ui/lib/render-id/render-id.service';
import { CheckboxComponent } from '@internal/ui/lib/checkbox/checkbox.component';
import {
  PopoverContentDirective,
  PopoverTriggerDirective,
} from '@internal/ui/lib/popover/popover.directive';
import type { DataTableFacetView } from '@internal/ui/lib/data-table/models/data-table/data-table-facet-view.interface';
import type { DataTableLabels } from '@internal/ui/lib/data-table/models/data-table/data-table-labels.interface';
import { DATA_TABLE_MARK_CLASSES } from '@internal/ui/lib/data-table/constants/data-table-mark.constants';
import { toggleValue } from '@internal/ui/lib/data-table/utils/data-table-facets/data-table-facets.utils';

/**
 * Component DataTableFacetFilterComponent
 * @class DataTableFacetFilterComponent
 *
 * @description
 * Toolbar button of one facet opening a popover of checkboxes, each with the number of rows it would
 * match. The popover stays open while options are checked (a menu would close on each click); Escape or
 * an outside click closes it and focus returns to the button. The button is a quiet pill holding the
 * label alone; with checked values (`data-active`) it stands out and adds a dot and their number, their
 * names being the removable chips of the filter bar.
 */
@Component({
  selector: 'ui-data-table-facet-filter',
  imports: [ButtonDirective, CheckboxComponent, PopoverContentDirective, PopoverTriggerDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents', 'data-slot': 'data-table-facet-filter' },
  template: `
    <button
      #trigger
      uiBtn
      variant="ghost"
      size="sm"
      type="button"
      align="start"
      [class]="triggerClasses()"
      [uiPopoverTrigger]="panel"
      [attr.data-active]="selectedCount() > 0 ? '' : null"
    >
      <span class="min-w-0 truncate">{{ facet().label }}</span>
      @if (selectedCount(); as count) {
        <span
          class="inline-flex items-center gap-1.5 text-fg-muted tabular-nums before:size-1.5 before:rounded-full before:bg-brand"
          aria-hidden="true"
          >{{ count }}</span
        >
        <span class="sr-only">, {{ labels().facetSelected(count) }}</span>
      }
    </button>
    <ng-template
      #panel="uiPopoverContent"
      uiPopoverContent
      [class]="'w-64 gap-0 p-[3px] text-sm/5'"
      [ariaLabel]="labels().facetPanel(facet().label)"
    >
      <!-- Nine rows at most, then the options scroll; « Effacer » stays visible below them. -->
      <fieldset
        class="flex max-h-[min(18rem,50dvh)] min-w-0 flex-col overflow-y-auto overscroll-contain"
        data-slot="data-table-facet-options"
      >
        <legend class="sr-only">{{ facet().label }}</legend>
        @for (option of facet().options; track option.value) {
          <!-- Rows enter in cascade, like menu options (menuOptionVariants cascade). -->
          <div
            class="flex min-h-9 animate-menu-in items-center gap-2.5 rounded-sm ps-2 text-fg-muted transition-colors duration-(--dur-pop) ease-orbit [animation-delay:calc(90ms+min(var(--i,0),8)*45ms)] hover:bg-surface-hover hover:text-fg has-checked:text-fg motion-reduce:animate-none motion-reduce:transition-none pointer-coarse:min-h-10"
            [style.--i]="$index"
          >
            <ui-checkbox
              size="sm"
              [class]="markClasses"
              [controlId]="baseId + '-' + $index"
              [checked]="option.selected"
              (checkedChange)="toggle(option.value)"
            />
            <label
              class="flex min-h-9 min-w-0 flex-1 cursor-pointer items-center gap-2.5 pe-2 pointer-coarse:min-h-10"
              [for]="baseId + '-' + $index"
            >
              <span class="min-w-0 flex-1 truncate">{{ option.label }}</span>
              <span class="text-[0.8125rem]/5 text-fg-faint tabular-nums">{{ option.count }}</span>
            </label>
          </div>
        }
      </fieldset>
      @if (selectedCount() > 0) {
        <div class="-mx-[3px] my-1 h-px shrink-0 bg-border" aria-hidden="true"></div>
        <button
          uiBtn
          variant="ghost"
          size="sm"
          type="button"
          class="animate-menu-in justify-start rounded-sm px-2 [animation-delay:calc(90ms+min(var(--i,0),8)*45ms)] motion-reduce:animate-none"
          [style.--i]="facet().options.length"
          (click)="valuesChanged.emit([])"
        >
          {{ labels().facetClear }}
        </button>
      }
    </ng-template>
  `,
})
export class DataTableFacetFilterComponent {
  // #region Properties
  /**
   * Property facet
   * @readonly
   *
   * @description
   * Facet label and counted options.
   *
   * @type {InputSignal<DataTableFacetView>}
   */
  public readonly facet: InputSignal<DataTableFacetView> = input.required<DataTableFacetView>();

  /**
   * Property labels
   * @readonly
   *
   * @description
   * Resolved texts of the owning table.
   *
   * @type {InputSignal<DataTableLabels>}
   */
  public readonly labels: InputSignal<DataTableLabels> = input.required<DataTableLabels>();

  /**
   * Property markClasses
   * @readonly
   *
   * @description
   * Colour of a checked option.
   *
   * @type {string}
   */
  protected readonly markClasses: string = DATA_TABLE_MARK_CLASSES;

  /**
   * Property triggerClasses
   * @readonly
   *
   * @description
   * Pill of the filter, 40 px high on a touch screen: raised at rest, selected once a value is checked.
   *
   * @type {Signal<string>}
   */
  protected readonly triggerClasses: Signal<string> = computed<string>((): string =>
    cn(
      'max-w-full px-3.5 hover:bg-surface-selected aria-expanded:bg-surface-selected aria-expanded:text-fg pointer-coarse:h-10',
      this.selectedCount() > 0 ? 'bg-surface-selected text-fg' : 'bg-surface-hover',
    ),
  );

  /**
   * Property valuesChanged
   * @readonly
   *
   * @description
   * Emits the checked values after a toggle or a clear.
   *
   * @type {OutputEmitterRef<readonly string[]>}
   */
  public readonly valuesChanged: OutputEmitterRef<readonly string[]> = output<readonly string[]>();

  /**
   * Property selectedCount
   * @readonly
   *
   * @description
   * Number of checked options.
   *
   * @type {Signal<number>}
   */
  protected readonly selectedCount: Signal<number> = computed<number>(
    () => this.facet().options.filter((option) => option.selected).length,
  );

  /**
   * Property trigger
   * @readonly
   *
   * @description
   * Button of the facet, focused by the filter bar.
   *
   * @type {Signal<ElementRef<HTMLButtonElement>>}
   */
  private readonly trigger: Signal<ElementRef<HTMLButtonElement>> = viewChild.required<
    string,
    ElementRef<HTMLButtonElement>
  >('trigger', { read: ElementRef });

  /**
   * Property baseId
   * @readonly
   *
   * @description
   * Prefix of the option checkbox ids, unique per facet button.
   *
   * @type {string}
   */
  protected readonly baseId: string =
    inject<RenderIdService>(RenderIdService).next('ui-data-table-facet-');
  // #endregion

  // #region Methods
  /**
   * Method focus
   * @method focus
   *
   * @description
   * Focuses the facet button.
   */
  public focus(): void {
    this.trigger().nativeElement.focus();
  }

  /**
   * Method toggle
   * @method toggle
   *
   * @description
   * Emits the checked values with one option flipped.
   *
   * @param {string} value - Option value toggled.
   */
  protected toggle(value: string): void {
    const checked: string[] = this.facet()
      .options.filter((option) => option.selected)
      .map((option) => option.value);
    this.valuesChanged.emit(toggleValue(checked, value));
  }
  // #endregion
}

import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  model,
  output,
  type InputSignal,
  type InputSignalWithTransform,
  type ModelSignal,
  type OutputEmitterRef,
  type Signal,
} from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';
import { NgIcon } from '@ng-icons/core';
import { lucideX } from '@ng-icons/lucide';
import { TECHS, TechIconComponent, techDefinition, techKey } from '@vfortin/content-web-ui';
import {
  ComboboxComponent,
  ComboboxItemTemplateDirective,
  SORTABLE_IMPORTS,
  type ComboboxEntry,
  type SortableMove,
} from '@vfortin/ui';

/**
 * Component TechPickerComponent
 * @class TechPickerComponent
 *
 * @description
 * Ordered list of technologies of the site: a search in the catalogue (`TECHS`) adds one at the end, and
 * the chosen ones follow as pills with their logo, sorted by dragging or with the side arrows. It stores
 * the catalogue keys and binds through Signal Forms (`FormValueControl<readonly string[]>`). A stored key
 * that has left the catalogue keeps its pill, under its own name.
 *
 * `lead` tells apart the first technologies that the page names in a text: the others are muted.
 *
 * ```html
 * <ui-field label="Technologies" controlId="hero-techs">
 *   <content-tech-picker controlId="hero-techs" [limit]="16" [lead]="6" [formField]="form.heroTechs" />
 * </ui-field>
 * ```
 */
@Component({
  selector: 'content-tech-picker',
  imports: [
    ComboboxComponent,
    ComboboxItemTemplateDirective,
    NgIcon,
    SORTABLE_IMPORTS,
    TechIconComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-w-0 flex-col gap-3', 'data-slot': 'tech-picker' },
  templateUrl: './tech-picker.component.html',
})
export class TechPickerComponent implements FormValueControl<readonly string[]> {
  // #region Properties
  /**
   * Property value
   * @readonly
   *
   * @description
   * Catalogue keys, in the order of the site.
   *
   * @type {ModelSignal<readonly string[]>}
   */
  public readonly value: ModelSignal<readonly string[]> = model<readonly string[]>([]);

  /**
   * Property disabled
   * @readonly
   *
   * @description
   * Blocks every change.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly disabled: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property controlId
   * @readonly
   *
   * @description
   * Id of the search field, named by the label of the enclosing `ui-field`.
   *
   * @type {InputSignal<string>}
   */
  public readonly controlId: InputSignal<string> = input.required<string>();

  /**
   * Property limit
   * @readonly
   *
   * @description
   * Most technologies allowed.
   *
   * @type {InputSignal<number>}
   */
  public readonly limit: InputSignal<number> = input.required<number>();

  /**
   * Property lead
   * @readonly
   *
   * @description
   * Number of first technologies drawn stronger than the others; `null` draws them all alike.
   *
   * @type {InputSignal<number | null>}
   */
  public readonly lead: InputSignal<number | null> = input<number | null>(null);

  /**
   * Property describedBy
   * @readonly
   *
   * @description
   * Ids of the hint and of the error of the search field.
   *
   * @type {InputSignal<string | undefined>}
   */
  public readonly describedBy: InputSignal<string | undefined> = input<string>();

  /**
   * Property touch
   * @readonly
   *
   * @description
   * Marks the bound field as touched once the reader leaves the search.
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly touch: OutputEmitterRef<void> = output<void>();

  /**
   * Property full
   * @readonly
   *
   * @description
   * Whether the list holds all the technologies it can.
   *
   * @type {Signal<boolean>}
   */
  protected readonly full: Signal<boolean> = computed<boolean>(
    (): boolean => this.value().length >= this.limit(),
  );

  /**
   * Property entries
   * @readonly
   *
   * @description
   * Technologies of the catalogue that are not chosen yet, in the alphabetical order of their names.
   *
   * @type {Signal<readonly ComboboxEntry<string>[]>}
   */
  protected readonly entries: Signal<readonly ComboboxEntry<string>[]> = computed<
    readonly ComboboxEntry<string>[]
  >((): readonly ComboboxEntry<string>[] => {
    const chosen: Set<string> = new Set<string>(this.value().map(techKey));
    return Object.entries(TECHS)
      .filter(([key]: [string, { readonly label: string }]): boolean => !chosen.has(key))
      .map(([key, { label }]: [string, { readonly label: string }]): ComboboxEntry<string> => ({
        value: key,
        label,
        keywords: [key, label],
      }))
      .sort((a: ComboboxEntry<string>, b: ComboboxEntry<string>): number =>
        a.label.localeCompare(b.label),
      );
  });

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Icon of the button that takes a technology away.
   *
   * @type {{ readonly remove: typeof lucideX }}
   */
  protected readonly icons: { readonly remove: typeof lucideX } = { remove: lucideX } as const;

  /**
   * Property host
   * @readonly
   *
   * @description
   * Element of the control, which holds the pills.
   *
   * @type {HTMLElement}
   */
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Injector of the focus given back after a change.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);
  // #endregion

  // #region Methods
  /**
   * Method focus
   * @method focus
   *
   * @description
   * Moves the focus to the search field.
   *
   * @param {FocusOptions} [options] - Native focus options.
   *
   * @returns {void}
   */
  public focus(options?: FocusOptions): void {
    this.host.querySelector<HTMLInputElement>('input')?.focus(options);
  }

  /**
   * Method techName
   * @method techName
   *
   * @description
   * Name of a technology, or its key once it has left the catalogue.
   *
   * @param {string} key - Stored key.
   *
   * @returns {string} The name.
   */
  protected techName(key: string): string {
    return techDefinition(key).label;
  }

  /**
   * Method moveLabel
   * @method moveLabel
   *
   * @description
   * Accessible name of the pill that moves a technology.
   *
   * @param {string} key - Stored key.
   *
   * @returns {string} The name.
   */
  protected moveLabel(key: string): string {
    return $localize`:@@admin.techPicker.move:Déplacer ${this.techName(key)}:name:`;
  }

  /**
   * Method removeLabel
   * @method removeLabel
   *
   * @description
   * Accessible name of the button that takes a technology away.
   *
   * @param {string} key - Stored key.
   *
   * @returns {string} The name.
   */
  protected removeLabel(key: string): string {
    return $localize`:@@admin.techPicker.remove:Retirer ${this.techName(key)}:name:`;
  }

  /**
   * Method add
   * @method add
   *
   * @description
   * Adds the technology picked in the search at the end of the list. The last one that fits closes the search:
   * the focus goes to the button that takes it away.
   *
   * @param {unknown} key - Value of the search.
   *
   * @returns {void}
   */
  protected add(key: unknown): void {
    if (typeof key !== 'string' || this.disabled() || this.full()) return;
    if (this.value().some((chosen: string): boolean => techKey(chosen) === key)) return;
    this.value.set([...this.value(), key]);
    if (this.full()) this.focusLater(this.value().length - 1, 'remove');
  }

  /**
   * Method remove
   * @method remove
   *
   * @description
   * Takes a technology away; the focus goes to the one that takes its place, else to the search.
   *
   * @param {number} index - Place in the list.
   *
   * @returns {void}
   */
  protected remove(index: number): void {
    if (this.disabled()) return;
    this.value.set(
      this.value().filter((_key: string, position: number): boolean => position !== index),
    );
    this.focusLater(Math.min(index, this.value().length - 1), 'remove');
  }

  /**
   * Method move
   * @method move
   *
   * @description
   * Applies a move of the sortable list; after a keyboard move the pill keeps the focus.
   *
   * @param {SortableMove} move - Places before and after.
   *
   * @returns {void}
   */
  protected move(move: SortableMove): void {
    const next: string[] = [...this.value()];
    const [key] = next.splice(move.previousIndex, 1);
    if (key === undefined) return;
    next.splice(move.currentIndex, 0, key);
    this.value.set(next);
    if (move.keyboard) this.focusLater(move.currentIndex, 'move');
  }

  /**
   * Method focusLater
   * @method focusLater
   *
   * @description
   * Focuses a button of a pill once the list is rendered, or the search when the list is empty.
   *
   * @param {number} index - Place of the pill.
   * @param {'move' | 'remove'} button - Button of the pill.
   *
   * @returns {void}
   */
  private focusLater(index: number, button: 'move' | 'remove'): void {
    afterNextRender(
      {
        read: (): void => {
          const target: HTMLElement | undefined = [
            ...this.host.querySelectorAll<HTMLElement>(`[data-slot="tech-picker-${button}"]`),
          ][index];
          if (target) target.focus();
          else this.focus();
        },
      },
      { injector: this.injector },
    );
  }
  // #endregion
}

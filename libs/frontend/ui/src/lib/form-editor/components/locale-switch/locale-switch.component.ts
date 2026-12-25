import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
  type InputSignal,
  type ModelSignal,
  type Signal,
} from '@angular/core';
import {
  ToggleGroupDirective,
  ToggleGroupItemDirective,
} from '@internal/ui/lib/toggle-group/toggle-group.directive';
import { TooltipDirective } from '@internal/ui/lib/tooltip/tooltip.directive';
import { CONTENT_LOCALE_LABELS } from '@internal/ui/lib/form-editor/constants/content-locale-labels.constants';
import type { ContentLocale } from '@internal/ui/lib/form-editor/models/content-locale/content-locale.type';
import type { LocaleFieldState } from '@internal/ui/lib/form-editor/models/locale-field-state/locale-field-state.type';

/**
 * Component LocaleSwitchComponent
 * @class LocaleSwitchComponent
 *
 * @description
 * Language toggle of a bilingual field (the owner's choice over page-level language tabs), placed at
 * the end of the field's label row (`uiFieldLabelAside`): « FR » and « EN » in a pill of 28 px, whose
 * margins give 4 px back to the 24 px of that row, and whose thumb slides under the shown language (without motion on request). A touch screen gets
 * wider buttons with a 40 px high target. It keeps the `uiToggleGroup` behaviour (pressed buttons,
 * arrow keys). The full language name is each button's tooltip and accessible name; a dot marks a
 * language whose translation is missing (amber) or which holds a shown error (red), also spelled out
 * for screen readers. `localeFieldStates` computes the states.
 */
@Component({
  selector: 'ui-locale-switch',
  imports: [ToggleGroupDirective, ToggleGroupItemDirective, TooltipDirective],
  templateUrl: './locale-switch.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '-my-0.5 flex shrink-0' },
})
export class LocaleSwitchComponent {
  // #region Properties
  /**
   * Property value
   * @readonly
   *
   * @description
   * Language the field shows.
   *
   * @type {ModelSignal<ContentLocale>}
   */
  public readonly value: ModelSignal<ContentLocale> = model<ContentLocale>('fr');

  /**
   * Property label
   * @readonly
   *
   * @description
   * Label of the field, which names the toggle (« Langue du champ Intitulé »).
   *
   * @type {InputSignal<string>}
   */
  public readonly label: InputSignal<string> = input.required<string>();

  /**
   * Property states
   * @readonly
   *
   * @description
   * State of each language of the field.
   *
   * @type {InputSignal<Readonly<Record<ContentLocale, LocaleFieldState>>>}
   */
  public readonly states: InputSignal<Readonly<Record<ContentLocale, LocaleFieldState>>> = input<
    Readonly<Record<ContentLocale, LocaleFieldState>>
  >({ fr: 'filled', en: 'filled' });

  /**
   * Property locales
   * @readonly
   *
   * @description
   * Languages, in toggle order.
   *
   * @type {readonly ContentLocale[]}
   */
  protected readonly locales: readonly ContentLocale[] = ['fr', 'en'];

  /**
   * Property names
   * @readonly
   *
   * @description
   * Name of each language, written in that language.
   *
   * @type {Readonly<Record<ContentLocale, string>>}
   */
  protected readonly names: Readonly<Record<ContentLocale, string>> = CONTENT_LOCALE_LABELS;

  /**
   * Property groupClasses
   * @readonly
   *
   * @description
   * Pill of both buttons without a border, on the hover surface, which shows on a tile as on the page; its own stacking context
   * for the thumb.
   *
   * @type {string}
   */
  protected readonly groupClasses: string =
    'relative isolate h-7 gap-0 rounded-full bg-surface-hover p-0.5';

  /**
   * Property thumbClasses
   * @readonly
   *
   * @description
   * Selected surface under the shown language, one button wide, sliding between the two.
   *
   * @type {string}
   */
  protected readonly thumbClasses: string = [
    'pointer-events-none absolute inset-y-0.5 start-0.5 -z-10 w-9 rounded-full bg-surface-selected pointer-coarse:w-11',
    'transition-transform duration-(--dur-roll) ease-orbit motion-reduce:transition-none',
  ].join(' ');

  /**
   * Property itemClasses
   * @readonly
   *
   * @description
   * Text buttons without a fill of their own (the thumb shows the pressed one); on a touch screen the
   * target grows to 40 px over the room around the label row, short of the control below.
   *
   * @type {string}
   */
  protected readonly itemClasses: string = [
    'relative h-6 w-9 min-w-0 rounded-full px-0 text-[13px]/5 font-medium tracking-normal',
    'hover:bg-transparent aria-pressed:bg-transparent',
    "pointer-coarse:w-11 pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-top-3 pointer-coarse:after:-bottom-1.5 pointer-coarse:after:content-['']",
  ].join(' ');

  /**
   * Property offset
   * @readonly
   *
   * @description
   * Thumb shift to the shown language, in button widths (left to right: both admin languages are).
   *
   * @type {Signal<string>}
   */
  protected readonly offset: Signal<string> = computed<string>(
    () => `translateX(${this.locales.indexOf(this.value()) * 100}%)`,
  );

  /**
   * Property groupLabel
   * @readonly
   *
   * @description
   * Accessible name of the toggle, from the field label (« Langue du champ Intitulé »).
   *
   * @type {Signal<string>}
   */
  protected readonly groupLabel: Signal<string> = computed<string>(
    (): string => $localize`:@@ui.localeSwitch.label:Langue du champ ${this.label()}:field:`,
  );
  // #endregion

  // #region Methods
  /**
   * Method stateText
   * @method stateText
   *
   * @description
   * Wording of a language state, empty when filled.
   *
   * @param {LocaleFieldState} state - State.
   *
   * @returns {string} Text.
   */
  protected stateText(state: LocaleFieldState): string {
    return state === 'error'
      ? $localize`:@@ui.localeSwitch.error:à corriger`
      : state === 'empty'
        ? $localize`:@@ui.localeSwitch.empty:à compléter`
        : '';
  }

  /**
   * Method tooltip
   * @method tooltip
   *
   * @description
   * Tooltip of a button: the language name, followed by its state when it has one.
   *
   * @param {ContentLocale} locale - Language of the button.
   * @param {string} note - Wording of its state, empty when filled.
   *
   * @returns {string} Text.
   */
  protected tooltip(locale: ContentLocale, note: string): string {
    const language: string = this.names[locale];
    return note
      ? $localize`:@@ui.localeSwitch.tooltip:${language}:language:\u00a0: ${note}:state:`
      : language;
  }

  /**
   * Method select
   * @method select
   *
   * @description
   * Shows the chosen language.
   *
   * @param {unknown} value - Value of the toggle group.
   *
   * @returns {void}
   */
  protected select(value: unknown): void {
    if (value === 'fr' || value === 'en') this.value.set(value);
  }
  // #endregion
}

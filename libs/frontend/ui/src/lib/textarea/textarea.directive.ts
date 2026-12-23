import {
  type InputSignal,
  type Signal,
  Directive,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import { cn } from '@internal/ui/lib/class-names/class-names.utils';
import { type InputSize, inputVariants } from '@internal/ui/lib/input/constants/input.variants';
import { textareaVariants } from '@internal/ui/lib/textarea/constants/textarea.variants';
import { reflectFieldInvalid } from '@internal/ui/lib/field/utils/field-invalid/field-invalid.utils';

/**
 * Directive TextareaDirective
 * @class TextareaDirective
 *
 * @description
 * Applies Orbite input and multiline sizing classes to a native textarea element, which grows with its
 * text from its static `rows` to 60 % of the screen (`inputVariants`).
 */
@Directive({
  selector: 'textarea[uiTextarea]',
  host: { '[class]': 'classes()', '[style.--field-rows]': 'rows', 'data-slot': 'textarea' },
})
export class TextareaDirective {
  // #region Properties
  /**
   * Property size
   * @readonly
   *
   * @description
   * Input dimensions shared with the single-line input component.
   *
   * @type {InputSignal<InputSize>}
   */
  public readonly size: InputSignal<InputSize> = input<InputSize>('md');

  /**
   * Property class
   * @readonly
   *
   * @description
   * Additional utility classes merged with the input and textarea size classes.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property rows
   * @readonly
   *
   * @description
   * Static `rows` of the element, the least number of lines shown while the field grows.
   *
   * @type {string | null}
   */
  protected readonly rows: string | null =
    inject<ElementRef<HTMLTextAreaElement>>(ElementRef).nativeElement.getAttribute('rows');

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Multiline input classes combining shared input styling, the size spacing and caller classes.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>((): string =>
    cn(
      inputVariants({ size: this.size(), multiline: true }),
      textareaVariants({ size: this.size() }),
      this.class(),
    ),
  );
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Exposes the enclosing `ui-field`'s error as `aria-invalid` on the control.
   */
  public constructor() {
    reflectFieldInvalid();
  }
  // #endregion
}

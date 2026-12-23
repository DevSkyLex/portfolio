import { Directive, computed, input, type InputSignal, type Signal } from '@angular/core';
import { cn } from '@internal/ui/lib/class-names/class-names.utils';

/**
 * Directive KbdDirective
 * @class KbdDirective
 *
 * @description
 * Styles a native keyboard-key element as a flat cap: 11 px sans text on a quiet ground, no edge.
 */
@Directive({
  selector: 'kbd[uiKbd]',
  host: { '[class]': 'classes()', 'data-slot': 'kbd' },
})
export class KbdDirective {
  // #region Properties
  /**
   * Property class
   * @readonly
   *
   * @description
   * Additional host classes merged with the keycap styling.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Host class string for a non-interactive keyboard key. The ground is the translucent hover ink, so
   * that a cap reads the same on the page, a card, a menu or a tooltip.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>(() =>
    cn(
      'pointer-events-none inline-flex h-[18px] w-fit min-w-[18px] items-center justify-center gap-0.5 rounded-xs bg-surface-hover px-1 font-sans text-[11px]/3 font-medium text-fg-muted select-none',
      '[&_svg]:size-2.5',
      this.class(),
    ),
  );
  // #endregion
}

/**
 * Directive KbdGroupDirective
 * @class KbdGroupDirective
 *
 * @description
 * Styles the native `kbd` container for a displayed key combination.
 */
@Directive({
  selector: '[uiKbdGroup]',
  host: { '[class]': 'classes()', 'data-slot': 'kbd-group' },
})
export class KbdGroupDirective {
  // #region Properties
  /**
   * Property class
   * @readonly
   *
   * @description
   * Additional host classes merged with the key-combination layout.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Compact inline layout for the key combination and separators, in the type of the caps.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>(() =>
    cn('inline-flex items-center gap-0.5 font-sans text-[11px]/3 text-fg-faint', this.class()),
  );
  // #endregion
}

import {
  Directive,
  computed,
  input,
  type InputSignal,
  type InputSignalWithTransform,
  type Signal,
} from '@angular/core';
import { booleanAttribute } from '@internal/ui/lib/boolean-attribute/boolean-attribute.utils';
import { cn } from '@internal/ui/lib/class-names/class-names.utils';
import {
  type CardSize,
  type CardVariant,
  cardVariants,
} from '@internal/ui/lib/card/constants/card.variants';

/**
 * Directive CardDirective
 * @class CardDirective
 *
 * @description
 * Applies a card surface treatment to a semantic article, section or generic container without replacing its native element.
 */
@Directive({
  selector: '[uiCard]',
  host: { '[class]': 'classes()', '[attr.data-size]': 'size()', 'data-slot': 'card' },
})
export class CardDirective {
  // #region Properties
  /**
   * Property variant
   * @readonly
   *
   * @description
   * Surface style applied to the host, defaulting to the raised card treatment.
   *
   * @type {InputSignal<CardVariant>}
   */
  public readonly variant: InputSignal<CardVariant> = input<CardVariant>('default');

  /**
   * Property size
   * @readonly
   *
   * @description
   * Inset shared by the card and its parts, and size of its title: `sm` in a dense page.
   *
   * @type {InputSignal<CardSize>}
   */
  public readonly size: InputSignal<CardSize> = input<CardSize>('md');

  /**
   * Property class
   * @readonly
   *
   * @description
   * Caller classes merged with the selected card surface recipe.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Merged variant and caller classes applied to the card host.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>(() =>
    cn(cardVariants({ variant: this.variant(), size: this.size() }), this.class()),
  );
  // #endregion
}

/**
 * Directive CardHeaderDirective
 * @class CardHeaderDirective
 *
 * @description
 * Arranges card title and description, reserving a second grid column when a card action is present.
 */
@Directive({
  selector: '[uiCardHeader]',
  host: { '[class]': 'classes()', 'data-slot': 'card-header' },
})
export class CardHeaderDirective {
  // #region Properties
  /**
   * Property class
   * @readonly
   *
   * @description
   * Caller classes merged with the container-query grid layout.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Merged classes applied to the card header host.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>(() =>
    cn(
      '@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-1.5 px-(--card-space) has-[[data-slot=card-action]]:grid-cols-[minmax(0,1fr)_auto]',
      this.class(),
    ),
  );
  // #endregion
}

/**
 * Directive CardTitleDirective
 * @class CardTitleDirective
 *
 * @description
 * Styles a card heading while leaving the consumer responsible for choosing the correct heading level.
 */
@Directive({
  selector: '[uiCardTitle]',
  host: { '[class]': 'classes()', 'data-slot': 'card-title' },
})
export class CardTitleDirective {
  // #region Properties
  /**
   * Property class
   * @readonly
   *
   * @description
   * Caller classes merged with the card title typography.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Merged classes applied to the heading host.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>(() =>
    cn(
      'text-lg/[26px] font-semibold text-balance text-fg group-data-[size=sm]/card:text-base/6',
      this.class(),
    ),
  );
  // #endregion
}

/**
 * Directive CardDescriptionDirective
 * @class CardDescriptionDirective
 *
 * @description
 * Applies muted, readable description typography to card supporting copy.
 */
@Directive({
  selector: '[uiCardDescription]',
  host: { '[class]': 'classes()', 'data-slot': 'card-description' },
})
export class CardDescriptionDirective {
  // #region Properties
  /**
   * Property class
   * @readonly
   *
   * @description
   * Caller classes merged with the card description typography.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Merged classes applied to the description host.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>(() =>
    cn('text-small text-pretty text-fg-muted', this.class()),
  );
  // #endregion
}

/**
 * Directive CardActionDirective
 * @class CardActionDirective
 *
 * @description
 * Places an optional action in the second grid column at the top of a card header.
 */
@Directive({
  selector: '[uiCardAction]',
  host: { '[class]': 'classes()', 'data-slot': 'card-action' },
})
export class CardActionDirective {
  // #region Properties
  /**
   * Property class
   * @readonly
   *
   * @description
   * Caller classes merged with the header action positioning rules.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Merged classes applied to the card action host.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>(() =>
    cn('col-start-2 row-span-2 row-start-1 self-start justify-self-end', this.class()),
  );
  // #endregion
}

/**
 * Directive CardContentDirective
 * @class CardContentDirective
 *
 * @description
 * Applies the inset of the card to its content. A `flush` content runs to both edges, for a table without
 * a frame of its own: its edge cells, its toolbar and its empty state take the inset instead, and its last
 * row closes the card.
 */
@Directive({
  selector: '[uiCardContent]',
  host: { '[class]': 'classes()', 'data-slot': 'card-content' },
})
export class CardContentDirective {
  // #region Properties
  /**
   * Property flush
   * @readonly
   *
   * @description
   * Whether the content runs to the edges of the card, down to its foot when it comes last.
   *
   * @type {InputSignalWithTransform<boolean, boolean | ''>}
   */
  public readonly flush: InputSignalWithTransform<boolean, boolean | ''> = input<
    boolean,
    boolean | ''
  >(false, { transform: booleanAttribute });

  /**
   * Property class
   * @readonly
   *
   * @description
   * Caller classes merged with the content inset.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Merged classes applied to the content host.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>(() =>
    cn(
      this.flush()
        ? [
            'min-w-0 overflow-hidden last:-mb-(--card-space) last:rounded-b-[inherit]',
            'last:[&_tr:last-child>td]:border-b-0 [&_tr>:first-child]:ps-(--card-space) [&_tr>:last-child]:pe-(--card-space)',
            '[&_[data-slot=data-table-filters]>div>div]:px-(--card-space) [&_[data-slot=data-table-toolbar]]:px-(--card-space)',
            '[&_[data-slot=data-table-empty]]:px-(--card-space) last:[&_[data-slot=data-table-empty]]:border-b-0 [&_[data-slot=data-table-foot]]:px-(--card-space)',
          ]
        : 'px-(--card-space)',
      this.class(),
    ),
  );
  // #endregion
}

/**
 * Directive CardFooterDirective
 * @class CardFooterDirective
 *
 * @description
 * Aligns footer actions and content with a consistent gap and horizontal inset.
 */
@Directive({
  selector: '[uiCardFooter]',
  host: { '[class]': 'classes()', 'data-slot': 'card-footer' },
})
export class CardFooterDirective {
  // #region Properties
  /**
   * Property class
   * @readonly
   *
   * @description
   * Caller classes merged with footer alignment and inset styles.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Merged classes applied to the card footer host.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>(() =>
    cn('flex items-center gap-3 px-(--card-space)', this.class()),
  );
  // #endregion
}

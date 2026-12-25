import { Directive, computed, input, type InputSignal, type Signal } from '@angular/core';
import { cn } from '@internal/ui/lib/class-names/class-names.utils';

/**
 * Directive PageHeaderTitleDirective
 * @class PageHeaderTitleDirective
 *
 * @description
 * The page's heading inside `ui-page-header`, usually its one `h1`, on one line. A count may follow the
 * text in a `span`; anything else about the page belongs to `uiPageHeaderMeta`.
 */
@Directive({
  selector: '[uiPageHeaderTitle]',
  host: { '[class]': 'classes()', 'data-slot': 'page-header-title' },
})
export class PageHeaderTitleDirective {
  // #region Properties
  /**
   * Property class
   * @readonly
   *
   * @description
   * Additional classes merged with the title type.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property classes
   * @readonly
   *
   * @description
   * 22 px title in the display type of the public site, 18 px on a narrow page, ending in an ellipsis when it is longer
   * than the bar has room for. Its 26 px line leaves the height of the meta under it. The count after it is quiet.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>((): string =>
    cn(
      'max-w-full shrink-0 truncate font-display text-d3 leading-6.5 text-fg @max-[640px]:text-lg/6 [&>span]:ms-2 [&>span]:font-normal [&>span]:text-fg-muted',
      this.class(),
    ),
  );
  // #endregion
}

/**
 * Directive PageHeaderMetaDirective
 * @class PageHeaderMetaDirective
 *
 * @description
 * One short line beside the title (a status badge, a date, a version), under it on a narrow page. It
 * truncates before the title does, so it never carries what the page cannot do without.
 */
@Directive({
  selector: '[uiPageHeaderMeta]',
  host: { '[class]': 'classes()', 'data-slot': 'page-header-meta' },
})
export class PageHeaderMetaDirective {
  // #region Properties
  /**
   * Property class
   * @readonly
   *
   * @description
   * Additional classes merged with the meta line.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Muted 14 px line. Its items flow as text, so that the whole line ends in one ellipsis: each takes
   * the 20 px line box (`align-top`), which puts a badge and a text on the same centre line, and a 6 px
   * start margin stands for the spaces Angular drops between them.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>((): string =>
    cn('min-w-0 truncate text-sm/5 text-fg-muted [&>*]:align-top [&>*+*]:ms-1.5', this.class()),
  );
  // #endregion
}

/**
 * Directive PageHeaderActionsDirective
 * @class PageHeaderActionsDirective
 *
 * @description
 * Group of the page's actions (buttons, menus, sheet triggers) at the end of the row, in the `sm` size, the primary one
 * last.
 */
@Directive({
  selector: '[uiPageHeaderActions]',
  host: { '[class]': 'classes()', 'data-slot': 'page-header-actions' },
})
export class PageHeaderActionsDirective {
  // #region Properties
  /**
   * Property class
   * @readonly
   *
   * @description
   * Additional classes merged with the actions row.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property classes
   * @readonly
   *
   * @description
   * End-aligned row of actions that keeps its size and only wraps when wider than the page.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>((): string =>
    cn(
      'ms-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-2 empty:hidden',
      this.class(),
    ),
  );
  // #endregion
}

import {
  type InputSignal,
  type Signal,
  DestroyRef,
  Directive,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
} from '@angular/core';
import { cn } from '@internal/ui/lib/class-names/class-names.utils';

/**
 * Directive PageHeaderTabsDirective
 * @class PageHeaderTabsDirective
 *
 * @description
 * 40 px row under the title of a `ui-page-header` holding the page's `uiTabsList`, or a list of links
 * marking the current one with `aria-current`. The tabs start on the page gutter and take the compact
 * 13 px size; the list drops its own hairline, so that the selected underline rests on the bar's. On a
 * narrow page the row scrolls sideways, without a scrollbar, instead of widening the page, and centres
 * the selected tab when the page opens and at each change.
 */
@Directive({
  selector: '[uiPageHeaderTabs]',
  host: { '[class]': 'classes()', 'data-slot': 'page-header-tabs' },
})
export class PageHeaderTabsDirective {
  // #region Properties
  /**
   * Property class
   * @readonly
   *
   * @description
   * Additional classes merged with the tabs row.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property element
   * @readonly
   *
   * @description
   * Scrolling row.
   *
   * @type {HTMLElement}
   */
  private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Sideways scroller with the gutter of the page. The triggers lose the negative margin that lays
   * them over a list's hairline, which would make the row scroll vertically by one pixel; their
   * underline goes down by their transparent border instead, onto the bar's hairline. The scrollbar needs an
   * important utility: the document's thin scrollbars (styles.css) are outside any layer.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>((): string =>
    cn(
      'flex h-10 min-w-0 scroll-px-6 [scrollbar-width:none]! overflow-x-auto overflow-y-hidden overscroll-x-contain px-[max(2rem,calc((100%_-_96rem)/2_+_2rem))] motion-safe:scroll-smooth @max-[640px]:px-4 [&::-webkit-scrollbar]:hidden',
      '[&_[data-slot=tabs-list]]:shrink-0 [&_[data-slot=tabs-list]]:gap-5 [&_[data-slot=tabs-list]]:border-b-0',
      '[&_[data-slot=tabs-trigger]]:mb-0 [&_[data-slot=tabs-trigger]]:h-10 [&_[data-slot=tabs-trigger]]:text-[13px]/5 [&_[data-slot=tabs-trigger]]:after:-bottom-px',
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
   * In the browser, brings the selected tab into view at once, then follows the selection through the
   * attributes that carry it, whichever tab set, link list or router writes them.
   */
  public constructor() {
    const destroyRef: DestroyRef = inject<DestroyRef>(DestroyRef);
    afterNextRender((): void => {
      this.reveal('instant');
      const observer: MutationObserver = new MutationObserver((): void => this.reveal('auto'));
      observer.observe(this.element, {
        attributes: true,
        attributeFilter: ['aria-selected', 'aria-current'],
        childList: true,
        subtree: true,
      });
      destroyRef.onDestroy((): void => observer.disconnect());
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method reveal
   *
   * @description
   * Scrolls the row, and only the row, so that the selected tab stands in its middle with its
   * neighbours on both sides; the browser stops at the ends, and a row that fits does not move.
   *
   * @param {ScrollBehavior} behavior - `instant`, or `auto` for the row's own smooth scrolling.
   */
  private reveal(behavior: ScrollBehavior): void {
    const tab: Element | null = this.element.querySelector(
      '[aria-selected="true"], [aria-current]:not([aria-current="false"])',
    );
    if (!tab || this.element.scrollWidth <= this.element.clientWidth) return;
    const row: DOMRect = this.element.getBoundingClientRect();
    const box: DOMRect = tab.getBoundingClientRect();
    const offset: number = box.left + box.width / 2 - (row.left + row.width / 2);
    this.element.scrollTo({ left: this.element.scrollLeft + offset, behavior });
  }
  // #endregion
}

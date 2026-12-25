import {
  type InputSignal,
  type Signal,
  type WritableSignal,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  afterNextRender,
  computed,
  contentChild,
  inject,
  input,
  signal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideChevronRight } from '@ng-icons/lucide';
import { cn } from '@internal/ui/lib/class-names/class-names.utils';
import { PageHeaderBackComponent } from '@internal/ui/lib/page-header/components/page-header-back/page-header-back.component';
import { SidebarTriggerComponent } from '@internal/ui/lib/sidebar/sidebar.component';

/**
 * Component PageHeaderComponent
 * @class PageHeaderComponent
 *
 * @description
 * The one bar of an application page, sticky at the top of the page: the `ui-sidebar-trigger` of the
 * enclosing layout (which renders nothing without a sidebar to toggle), the `uiPageHeaderBack` link to
 * the parent list followed by a chevron, the `uiPageHeaderTitle` heading, one muted `uiPageHeaderMeta`
 * line and, at the end, the `uiPageHeaderActions`, then an optional row of `uiPageHeaderTabs`. It
 * renders no text of its own, and pages draw no other bar. Its hairline shows once the page has scrolled under it: at
 * rest the title stands on the page, as on the public site (D59).
 *
 * Its height, bottom hairline included, is 56 px (`3.5rem`) and 96 px (`6rem`) with tabs: whatever a
 * page sticks under it uses these offsets (`--data-table-sticky-top`, a side panel, a toolbar), and its
 * anchors a matching `scroll-mt-*`. The meta stands beside the title while both fit there whole, else on its
 * own line under it, in the same height; a text longer than its line ends in an ellipsis. Below a 640 px
 * page container the meta is always under the title and the back link becomes an arrow. The bar only grows past
 * its height when the actions leave less than 96 px to the title, by wrapping them under it: a page keeps a few
 * short actions there on a phone. `--page-heading` on the bar sets another room, such as `max-content` for a
 * short title that must stay whole.
 */
@Component({
  selector: 'ui-page-header',
  imports: [NgIcon, SidebarTriggerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'classes()',
    '[attr.data-scrolled]': 'scrolled() ? "" : null',
    'data-slot': 'page-header',
  },
  template: `
    <!-- One pixel short of 56: the host's hairline completes it. -->
    <div
      class="flex min-h-[calc(3.5rem-1px)] flex-wrap items-center gap-x-3 gap-y-1 gutter py-1 @max-[640px]:gap-y-2"
      data-slot="page-header-row"
    >
      <ui-sidebar-trigger class="-mx-2 shrink-0" />
      <ng-content select="[uiPageHeaderBack]" />
      @if (back()) {
        <!-- An icon's own display wins over a utility: the box around it hides it. -->
        <span
          class="-mx-1.5 flex shrink-0 text-fg-faint @max-[640px]:hidden"
          data-slot="page-header-separator"
          aria-hidden="true"
          ><ng-icon class="rtl:-scale-x-100" [svg]="icons.chevron" size="14"
        /></span>
      }
      <div
        class="flex min-w-0 flex-[999_1_var(--page-heading,6rem)] flex-wrap items-center gap-x-3 @max-[640px]:flex-col @max-[640px]:flex-nowrap @max-[640px]:items-stretch"
        data-slot="page-header-heading"
      >
        <ng-content select="[uiPageHeaderTitle]" />
        <ng-content select="[uiPageHeaderMeta]" />
      </div>
      <ng-content select="[uiPageHeaderActions]" />
    </div>
    <ng-content select="[uiPageHeaderTabs]" />
  `,
})
export class PageHeaderComponent {
  // #region Properties
  /**
   * Property class
   * @readonly
   *
   * @description
   * Additional host classes merged with the bar layout.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property back
   * @readonly
   *
   * @description
   * Projected link to the parent list, whose chevron the bar draws.
   *
   * @type {Signal<PageHeaderBackComponent | undefined>}
   */
  protected readonly back: Signal<PageHeaderBackComponent | undefined> =
    contentChild<PageHeaderBackComponent>(PageHeaderBackComponent);

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide glyph between the back link and the title.
   *
   * @type {{ readonly chevron: typeof lucideChevronRight }}
   */
  protected readonly icons: { readonly chevron: typeof lucideChevronRight } = {
    chevron: lucideChevronRight,
  } as const;

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Sticky bar on the page surface, over the sticky headings and toolbars of the page (`z-20`). `shrink-0`
   * keeps its height in a flex column.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>((): string =>
    cn(
      'sticky top-0 z-20 block shrink-0 border-b border-transparent bg-surface transition-colors duration-(--dur-pop) ease-orbit data-scrolled:border-border motion-reduce:transition-none',
      this.class(),
    ),
  );

  /** Whether the page has scrolled under the bar. */
  protected readonly scrolled: WritableSignal<boolean> = signal<boolean>(false);
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Follows the scroll of the window, the one that moves the pages of an application.
   */
  public constructor() {
    const destroyRef: DestroyRef = inject<DestroyRef>(DestroyRef);
    const view: (Window & typeof globalThis) | null = inject<Document>(DOCUMENT).defaultView;
    afterNextRender((): void => {
      if (!view) return;
      const read = (): void => this.scrolled.set(view.scrollY > 0);
      read();
      view.addEventListener('scroll', read, { passive: true });
      destroyRef.onDestroy((): void => view.removeEventListener('scroll', read));
    });
  }
  // #endregion
}

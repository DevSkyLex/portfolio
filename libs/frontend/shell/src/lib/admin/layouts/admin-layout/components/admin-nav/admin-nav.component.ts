import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  type ElementRef,
  inject,
  input,
  type InputSignal,
  LOCALE_ID,
  type Signal,
  signal,
  viewChild,
  type WritableSignal,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { CountBadgeComponent, KeyComponent, TooltipDirective } from '@vfortin/ui';
import { ADMIN_MESSAGES_PATH } from '@internal/web-shell/lib/admin/layouts/admin-layout/constants/admin-links.constants';
import { SIDEBAR_ITEM } from '@internal/web-shell/lib/admin/layouts/admin-layout/constants/sidebar-item.constants';
import type { AdminLinkGroup } from '@internal/web-shell/lib/admin/layouts/admin-layout/models/admin-link/admin-link-group.interface';

/**
 * Component AdminNavComponent
 * @class AdminNavComponent
 *
 * @description
 * Sections of the administration, by group. The icon of the current one stands on a key of the first screen, in the colour
 * of the site, and that key slides to the next section (D59, D60). In the 56 px rail the labels stay as accessible names.
 */
@Component({
  selector: 'app-admin-nav',
  imports: [
    CountBadgeComponent,
    KeyComponent,
    NgIcon,
    RouterLink,
    RouterLinkActive,
    TooltipDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: `
    <!--
      The only scrolling part of the sidebar: on a low window the head and the footer stay. It bleeds
      over the side padding, so that neither the scrollbar nor the overflow cuts the focus rings. The
      rail has no room for a scrollbar, and the entries never scroll sideways while the width moves.
    -->
    <nav
      class="-mx-3 -my-0.5 min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-3 py-0.5 group-data-collapsed/sidebar:[scrollbar-width:none]! @max-[1024px]:m-0 @max-[1024px]:flex-none @max-[1024px]:overflow-visible @max-[1024px]:p-0"
      aria-label="Administration"
      i18n-aria-label="@@admin.shell.nav.label"
    >
      <div #list class="relative flex flex-col gap-6 group-data-collapsed/sidebar:gap-5">
        @if (mark(); as top) {
          <!-- Under the icon of the current section. -->
          <ui-key
            class="absolute top-0 left-0.5 transition-transform duration-(--dur-roll) ease-orbit motion-reduce:transition-none"
            size="sm"
            [style.transform]="'translateY(' + top + 'px)'"
          />
        }
        @for (group of groups(); track group.id) {
          <div>
            @if (group.label) {
              <p
                class="mb-1 truncate px-2 text-[0.8125rem]/5 text-fg-faint group-data-collapsed/sidebar:sr-only"
                [id]="'admin-nav-' + group.id"
              >
                {{ group.label }}
              </p>
            }
            <ul
              class="flex flex-col gap-0.5"
              [attr.aria-labelledby]="group.label ? 'admin-nav-' + group.id : null"
            >
              @for (link of group.links; track link.path) {
                <li>
                  <a
                    class="${SIDEBAR_ITEM} group/entry relative aria-[current=page]:text-fg @max-[1024px]:h-10"
                    [routerLink]="link.path"
                    routerLinkActive
                    ariaCurrentWhenActive="page"
                    [uiTooltip]="link.label"
                    tooltipPosition="right"
                    [tooltipDisabled]="!rail()"
                  >
                    <ng-icon
                      class="mx-1.5 transition-colors duration-(--dur-pop) ease-orbit group-hover/entry:text-brand group-aria-[current=page]/entry:text-brand motion-reduce:transition-none"
                      [svg]="link.icon"
                      size="16"
                      strokeWidth="2.25"
                      aria-hidden="true"
                    />
                    <!-- The trailing space keeps the label apart from the count in the accessible name. -->
                    <span class="whitespace-nowrap group-data-collapsed/sidebar:sr-only"
                      >{{ link.label }}
                    </span>
                    <!-- A figure at the end of the row, after a dot; in the rail, the dot on the icon's corner. -->
                    @if (link.path === messagesPath && unread(); as count) {
                      <span
                        class="ms-auto size-1.5 shrink-0 rounded-full bg-brand group-data-collapsed/sidebar:absolute group-data-collapsed/sidebar:top-1 group-data-collapsed/sidebar:right-1 group-data-collapsed/sidebar:size-2"
                        aria-hidden="true"
                      ></span>
                      <ui-count-badge
                        class="-ms-1 h-auto min-w-0 bg-transparent px-0 pe-2 text-[0.8125rem]/4 group-data-collapsed/sidebar:sr-only"
                        [count]="count"
                        ><span class="sr-only"> {{ unreadLabel(count) }}</span></ui-count-badge
                      >
                    }
                  </a>
                </li>
              }
            </ul>
          </div>
        }
      </div>
    </nav>
  `,
})
export class AdminNavComponent {
  // #region Properties
  /** Groups of sections, in their order. */
  public readonly groups: InputSignal<readonly AdminLinkGroup[]> =
    input.required<readonly AdminLinkGroup[]>();

  /** Whether the sidebar is the icon rail, whose entries carry a tooltip. */
  public readonly rail: InputSignal<boolean> = input.required<boolean>();

  /** Number of messages not read yet; `null` while unknown. */
  public readonly unread: InputSignal<number | null> = input.required<number | null>();

  /** Section whose entry carries that number. */
  protected readonly messagesPath: typeof ADMIN_MESSAGES_PATH = ADMIN_MESSAGES_PATH;

  private readonly list: Signal<ElementRef<HTMLElement>> =
    viewChild.required<ElementRef<HTMLElement>>('list');

  /** Plural rules of the build locale, for the number of messages read by screen readers. */
  private readonly plurals: Intl.PluralRules = new Intl.PluralRules(inject<string>(LOCALE_ID));

  /** Top of the key, in pixels; `null` while the menu is folded and on a page of no section. */
  protected readonly mark: WritableSignal<number | null> = signal<number | null>(null);
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Moves the key once a link becomes the current one, and when the list changes its size.
   */
  public constructor() {
    const destroyRef: DestroyRef = inject<DestroyRef>(DestroyRef);
    const view: (Window & typeof globalThis) | null = inject<Document>(DOCUMENT).defaultView;
    afterNextRender((): void => {
      const list: HTMLElement = this.list().nativeElement;
      const place = (): void => this.place(list);
      place();
      const current: MutationObserver | null = view ? new view.MutationObserver(place) : null;
      current?.observe(list, {
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-current'],
      });
      const size: ResizeObserver | null = view?.ResizeObserver
        ? new view.ResizeObserver(place)
        : null;
      size?.observe(list);
      destroyRef.onDestroy((): void => {
        current?.disconnect();
        size?.disconnect();
      });
    });
  }
  // #endregion

  // #region Methods
  /** Words read after the number: French keeps the singular for 0 and 1, English for 1 only. */
  protected unreadLabel(count: number): string {
    return this.plurals.select(count) === 'one'
      ? $localize`:@@admin.shell.unread.one:non lu`
      : $localize`:@@admin.shell.unread.other:non lus`;
  }

  /** Reads the place of the current entry in the list; the key is centred on its row. */
  private place(list: HTMLElement): void {
    const entry: HTMLElement | null = list.querySelector<HTMLElement>('a[aria-current="page"]');
    this.mark.set(
      entry && entry.offsetHeight > 0
        ? this.top(entry, list) + Math.round((entry.offsetHeight - 30) / 2)
        : null,
    );
  }

  /** Distance from the top of the list, whatever stands between the two. */
  private top(entry: HTMLElement, list: HTMLElement): number {
    return Math.round(entry.getBoundingClientRect().top - list.getBoundingClientRect().top);
  }
  // #endregion
}

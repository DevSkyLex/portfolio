import type { DialogRef } from '@angular/cdk/dialog';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  type Signal,
  type TemplateRef,
  type WritableSignal,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  LOCALE_ID,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MaintenancePreviewService } from '@internal/web-shell/lib/maintenance-preview/maintenance-preview.service';
import { Meta } from '@angular/platform-browser';
import { NavigationEnd, NavigationSkipped, Router, RouterOutlet } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideRotateCw } from '@ng-icons/lucide';
import { AdminInboxSummaryPort } from '@vfortin/contact-web-data-access/summary';
import { AdminProjectNavigationPort } from '@vfortin/content-web-data-access/navigation';
import { AdminSessionPort } from '@vfortin/identity-web-data-access/session';
import type { Language } from '@internal/web-shell/lib/layout/site-layout/models/language/language.type';
import {
  type PanelSize,
  ResizableHandleComponent,
  ResizableLayoutService,
  ResizablePanelDirective,
  ResizablePanelGroupDirective,
  SIDEBAR_CONTROL,
  SheetService,
  SidebarGroupDirective,
  SidebarMenuButtonDirective,
  ToastService,
  ToasterComponent,
  TooltipDirective,
} from '@vfortin/ui';
import { filter, startWith } from 'rxjs';
import { AdminSidebarComponent } from '@internal/web-shell/lib/admin/layouts/admin-layout/components/admin-sidebar/admin-sidebar.component';
import { CommandPaletteComponent } from '@internal/web-shell/lib/admin/layouts/admin-layout/components/command-palette/command-palette.component';
import { ShortcutsDialogComponent } from '@internal/web-shell/lib/admin/layouts/admin-layout/components/shortcuts-dialog/shortcuts-dialog.component';
import {
  ADMIN_DOCUMENT_ATTRIBUTE,
  ADMIN_NARROW_QUERY,
  ADMIN_SCROLLBAR_LIMIT,
  ADMIN_SCROLLBAR_PROPERTY,
} from '@internal/web-shell/lib/admin/layouts/admin-layout/constants/admin-breakpoint.constants';
import {
  ADMIN_LINK_GROUPS,
  ADMIN_LINKS,
} from '@internal/web-shell/lib/admin/layouts/admin-layout/constants/admin-links.constants';
import { ADMIN_SIDEBAR_LAYOUT } from '@internal/web-shell/lib/admin/layouts/admin-layout/constants/admin-sidebar-layout.constants';
import { AdminSidebarStateService } from '@internal/web-shell/lib/admin/layouts/admin-layout/services/admin-sidebar-state/admin-sidebar-state.service';

/**
 * Component AdminLayoutComponent
 * @class AdminLayoutComponent
 *
 * @description
 * Hosts authenticated administration routes in the client-rendered, noindex area: the bordered sidebar
 * (`AdminSidebarComponent`), a command palette on Ctrl/Cmd+K, the keyboard shortcuts
 * help on `?` (D36) and the single toaster of the administration, which features fill through
 * `ToastService`. A skip link leads to the page. Above the narrow breakpoint the sidebar is
 * resizable between 200 and 360 px, its width remembered per viewer, and collapses to a 48 px icon
 * rail from the `ui-sidebar-trigger` of each page bar or `[` (`AdminSidebarStateService`, provided
 * here as `SIDEBAR_CONTROL`); below it the same trigger opens the sidebar in
 * a side sheet, which a navigation closes, as does the entry of the page already shown; the sheet goes
 * with the layout.
 *
 * While mounted, the layout marks `<html>` with `data-admin`, which drops the document's stable
 * scrollbar gutter (`apps/web/src/admin.css`), and spans the viewport scrollbar included: its
 * container width then equals the width `matchMedia` reads, so the `@max-[…]` container variants of
 * the administration pages switch at the same width as their `matchMedia` signals whether or not the
 * document scrolls. The page group gives the scrollbar's width back as a right margin.
 */
@Component({
  selector: 'app-admin-layout',
  imports: [
    AdminSidebarComponent,
    CommandPaletteComponent,
    NgIcon,
    NgTemplateOutlet,
    ResizableHandleComponent,
    ResizablePanelDirective,
    ResizablePanelGroupDirective,
    RouterOutlet,
    ShortcutsDialogComponent,
    SidebarGroupDirective,
    SidebarMenuButtonDirective,
    ToasterComponent,
    TooltipDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Routed pages reach the sidebar state through the layout's element injector.
  providers: [
    AdminSidebarStateService,
    { provide: SIDEBAR_CONTROL, useExisting: AdminSidebarStateService },
  ],
  // Page container spanning the viewport, scrollbar included (see the class comment).
  host: { class: '@container block w-screen', '(window:keydown)': 'toggleShortcut($event)' },
  template: `
    <!-- Off-screen until focused; fixed, so that showing it never moves the page. -->
    <a
      class="fixed top-2 left-2 z-50 -translate-y-12 rounded-md bg-fill px-4 py-2 text-[13px]/5 font-medium text-on-fill focus:translate-y-0"
      [href]="'#' + page.id"
      (click)="skipToContent($event, pageElement)"
      i18n="@@admin.shell.skip"
    >
      Aller au contenu
    </a>
    <!--
      Below 1024 px the sidebar leaves the group for a sheet; the important flex utilities override the
      panels' inline flex sizes from the container query, so that the page takes the whole width at the
      same CSS breakpoint.
    -->
    <div
      uiResizablePanelGroup
      #sidebarGroup="uiResizablePanelGroup"
      class="mr-(--admin-scrollbar) min-h-dvh w-auto bg-surface @max-[1024px]:flex-col"
      (layoutChange)="saveSidebar(sidebarGroup.pixelSizes()[0])"
    >
      <!--
        Collapsed, the important basis overrides the panel's inline flex (its width stays stored in the
        group, so expanding restores it); the flex only transitions during a toggle. The separator draws the
        line between the sidebar and the page; without it, the rail draws its own. Below 1024 px the
        sidebar leaves the page for a side sheet.
      -->
      <aside
        uiResizablePanel
        #sidebarPanel="uiResizablePanel"
        [defaultSize]="sidebarDefault()"
        [minSize]="sidebarLayout.limits[0].min"
        [maxSize]="sidebarLayout.limits[0].max"
        [attr.data-collapsible]="rail() ? 'icon' : null"
        [attr.data-transitioning]="sidebarState.transitioning() ? '' : null"
        class="group/sidebar sticky top-0 h-dvh border-border bg-surface data-[collapsible=icon]:flex-[0_0_49px]! data-[collapsible=icon]:border-e motion-safe:data-transitioning:transition-[flex] motion-safe:data-transitioning:duration-(--dur-roll) motion-safe:data-transitioning:ease-orbit @max-[1024px]:hidden"
        (transitionend)="settleSidebar($event)"
        (transitioncancel)="settleSidebar($event)"
      >
        @if (!narrow()) {
          <ng-container [ngTemplateOutlet]="sidebar" />
        }

        <!-- Inside the complementary landmark, along its edge, for the axe region rule. -->
        @if (!narrow() && !rail()) {
          <ui-resizable-handle
            #sidebarHandle
            label="Redimensionner la barre latérale"
            i18n-label="@@admin.shell.resizeSidebar"
            class="outline-2 hover:bg-border-hover focus-visible:bg-fg focus-visible:outline-accent/55 data-dragging:bg-fg"
            step="16px"
            (dblclick)="resetSidebar(sidebarGroup, sidebarHandle)"
          />
        }
      </aside>

      <main
        #page="uiResizablePanel"
        #pageElement
        tabindex="-1"
        uiResizablePanel
        [minSize]="sidebarLayout.limits[1].min"
        [maxSize]="sidebarLayout.limits[1].max"
        class="flex flex-col overflow-visible outline-none @max-[1024px]:flex-auto!"
      >
        <router-outlet />
      </main>
    </div>

    <!-- One content for both places: the panel of a wide window and the side sheet of a narrow one. -->
    <ng-template #sidebar>
      <app-admin-sidebar
        [groups]="linkGroups"
        [rail]="rail()"
        [unread]="inboxSummary.count() ?? 0"
        [siteHref]="siteHref"
        (searchRequested)="openPalette()"
        (shortcutsRequested)="openShortcuts()"
        (logoutRequested)="logout()"
      >
        @if (projectNavigation.callState().error) {
          <div uiSidebarGroup>
            <p
              role="alert"
              class="px-2 pb-1 text-[0.8125rem]/5 text-danger-ink group-data-[collapsible=icon]/sidebar:sr-only"
              i18n="@@admin.shell.projectsUnavailable"
            >
              Recherche d’articles indisponible.
            </p>
            <button
              uiSidebarMenuButton
              type="button"
              uiTooltip="Réessayer les articles"
              i18n-uiTooltip="@@admin.shell.projectsRetry"
              tooltipPosition="right"
              [tooltipDisabled]="!rail()"
              (click)="loadProjects()"
            >
              <ng-icon [svg]="icons.retry" size="16" aria-hidden="true" />
              <span i18n="@@admin.shell.projectsRetry">Réessayer les articles</span>
            </button>
          </div>
        }
      </app-admin-sidebar>
    </ng-template>

    <app-command-palette
      [links]="links"
      [projects]="projectNavigation.items()"
      (opened)="loadProjects()"
      (pageSelected)="go($event)"
      (siteSelected)="openSite()"
      (logoutSelected)="logout()"
      (shortcutsSelected)="openShortcuts()"
    />
    <app-shortcuts-dialog />
    <!-- Bottom right: clear of the sidebar. -->
    <ui-toaster position="bottom-right" />
  `,
})
export class AdminLayoutComponent {
  // #region Properties
  /**
   * Property session
   * @readonly
   *
   * @description
   * Owner-published identity capability used to revoke the current refresh-token family on logout.
   *
   * @type {AdminSessionPort}
   */
  private readonly session: AdminSessionPort = inject<AdminSessionPort>(AdminSessionPort);

  /** Marks this browser as the administrator's for the public maintenance preview (D56 revision). */
  private readonly maintenancePreview: MaintenancePreviewService =
    inject<MaintenancePreviewService>(MaintenancePreviewService);

  /**
   * Property toasts
   * @readonly
   *
   * @description
   * Application-wide notifications shown by the layout's toaster.
   *
   * @type {ToastService}
   */
  private readonly toasts: ToastService = inject<ToastService>(ToastService);

  /**
   * Property router
   * @readonly
   *
   * @description
   * Router used by the palette and to return the administrator to the login page after logout.
   *
   * @type {Router}
   */
  private readonly router: Router = inject<Router>(Router);

  /**
   * Property document
   * @readonly
   *
   * @description
   * Document whose window opens the public site in a new tab.
   *
   * @type {Document}
   */
  private readonly document: Document = inject<Document>(DOCUMENT);

  /**
   * Property projectNavigation
   * @readonly
   *
   * @description
   * Lists the projects offered by the palette, fetched each time it opens.
   *
   * @type {AdminProjectNavigationPort}
   */
  protected readonly projectNavigation: AdminProjectNavigationPort =
    inject<AdminProjectNavigationPort>(AdminProjectNavigationPort);

  /**
   * Property inboxSummary
   *
   * @description
   * Owner-published count lifecycle, refreshed by the inbox after successful mutations.
   */
  protected readonly inboxSummary: AdminInboxSummaryPort =
    inject<AdminInboxSummaryPort>(AdminInboxSummaryPort);

  /**
   * Property palette
   * @readonly
   *
   * @description
   * Command palette opened by the search entry and by Ctrl/Cmd+K.
   */
  private readonly palette: Signal<CommandPaletteComponent> =
    viewChild.required<CommandPaletteComponent>(CommandPaletteComponent);

  /**
   * Property shortcuts
   * @readonly
   *
   * @description
   * Keyboard shortcuts help, opened by `?` and from the palette.
   */
  private readonly shortcuts: Signal<ShortcutsDialogComponent> =
    viewChild.required<ShortcutsDialogComponent>(ShortcutsDialogComponent);

  /**
   * Property narrow
   * @readonly
   *
   * @description
   * Whether the sidebar is the side sheet of a narrow window; `false` where `matchMedia` is unavailable.
   *
   * @type {WritableSignal<boolean>}
   */
  protected readonly narrow: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property sidebarState
   * @readonly
   *
   * @description
   * Collapsed state of the sidebar, shared with the pages' triggers as `SIDEBAR_CONTROL`.
   *
   * @type {AdminSidebarStateService}
   */
  protected readonly sidebarState: AdminSidebarStateService =
    inject<AdminSidebarStateService>(AdminSidebarStateService);

  /**
   * Property rail
   * @readonly
   *
   * @description
   * Whether the sidebar shows as its icon rail: collapsed, from 1024 px up.
   *
   * @type {Signal<boolean>}
   */
  protected readonly rail: Signal<boolean> = this.sidebarState.rail;

  /**
   * Property sidebarPanel
   * @readonly
   *
   * @description
   * Sidebar panel, whose id the triggers reference with `aria-controls`.
   *
   * @type {Signal<ResizablePanelDirective | undefined>}
   */
  private readonly sidebarPanel: Signal<ResizablePanelDirective | undefined> =
    viewChild<ResizablePanelDirective>('sidebarPanel');

  /**
   * Property layouts
   * @readonly
   *
   * @description
   * Per-viewer storage of the sidebar width.
   *
   * @type {ResizableLayoutService}
   */
  private readonly layouts: ResizableLayoutService =
    inject<ResizableLayoutService>(ResizableLayoutService);

  /**
   * Property sidebarContent
   * @readonly
   *
   * @description
   * Content of the sidebar, shown by the panel or by the side sheet.
   *
   * @type {Signal<TemplateRef<unknown>>}
   */
  private readonly sidebarContent: Signal<TemplateRef<unknown>> =
    viewChild.required<TemplateRef<unknown>>('sidebar');

  /**
   * Property sheets
   * @readonly
   *
   * @description
   * Opens the side sheet of a narrow window.
   *
   * @type {SheetService}
   */
  private readonly sheets: SheetService = inject<SheetService>(SheetService);

  /**
   * Property sheet
   *
   * @description
   * Open side sheet of the sidebar, if any.
   *
   * @type {DialogRef<unknown, unknown> | null}
   */
  private sheet: DialogRef<unknown, unknown> | null = null;

  /**
   * Property sidebarLayout
   * @readonly
   *
   * @description
   * Default split, bounds and storage key of the sidebar and the page.
   */
  protected readonly sidebarLayout: typeof ADMIN_SIDEBAR_LAYOUT = ADMIN_SIDEBAR_LAYOUT;

  /**
   * Property sidebarWidth
   * @readonly
   *
   * @description
   * Last sidebar width in pixels, read from storage before the first render so the sidebar starts at
   * its remembered width (232 px by default, or after a percentage layout stored before), and kept in
   * step with each save.
   *
   * @type {WritableSignal<number>}
   */
  protected readonly sidebarWidth: WritableSignal<number> = signal<number>(
    this.layouts.readPixels(ADMIN_SIDEBAR_LAYOUT),
  );

  /**
   * Property sidebarDefault
   * @readonly
   *
   * @description
   * Sidebar width bound to its panel, as a pixel size.
   *
   * @type {Signal<PanelSize>}
   */
  protected readonly sidebarDefault: Signal<PanelSize> = computed<PanelSize>(
    (): PanelSize => `${this.sidebarWidth()}px` as const,
  );

  /**
   * Property linkGroups
   * @readonly
   *
   * @description
   * Administration sections shown in the sidebar, by group.
   */
  protected readonly linkGroups: typeof ADMIN_LINK_GROUPS = ADMIN_LINK_GROUPS;

  /**
   * Property links
   * @readonly
   *
   * @description
   * The same sections in one list, in the same order, offered by the command palette.
   */
  protected readonly links: typeof ADMIN_LINKS = ADMIN_LINKS;

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icon of the retry of the articles.
   *
   * @type {{ readonly retry: typeof lucideRotateCw }}
   */
  protected readonly icons: { readonly retry: typeof lucideRotateCw } = {
    retry: lucideRotateCw,
  } as const;

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Language of this build of the administration: French at `/fr/admin`, English at `/en/admin`.
   *
   * @type {Language}
   */
  protected readonly locale: Language = inject<string>(LOCALE_ID).startsWith('en') ? 'en' : 'fr';

  /**
   * Property siteHref
   * @readonly
   *
   * @description
   * Home page of the public site in the administration's language.
   *
   * @type {string}
   */
  protected readonly siteHref: string = `/${this.locale}/`;

  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Marks the administration document as unavailable to search crawlers, counts unread messages
   * on arrival and after each navigation, and connects the sidebar state to the narrow layout and
   * the sidebar panel.
   */
  public constructor() {
    inject<Meta>(Meta).updateTag({ name: 'robots', content: 'noindex, nofollow' });
    // Signed in: the public site may preview itself through a maintenance (D56 revision).
    afterNextRender((): void => this.maintenancePreview.markAdmin());
    this.sidebarState.connect(
      this.narrow.asReadonly(),
      computed<string | null>((): string | null => this.sidebarPanel()?.id ?? null),
    );
    effect((): void => {
      const open: boolean = this.sidebarState.sheetOpen();
      untracked((): void => (open ? this.openSidebar() : this.sheet?.close()));
    });
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        startWith(null),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.sidebarState.closeSheet();
        void this.inboxSummary.refresh();
      });
    // The entry of the page already shown navigates nowhere: it still dismisses the side sheet.
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationSkipped),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.sidebarState.closeSheet());
    effect((onCleanup): void => {
      if (!this.inboxSummary.callState().error) return;
      const id: string = untracked(() =>
        this.toasts.error(
          $localize`:@@admin.shell.inboxUnavailable:Nombre de messages indisponible.`,
          {
            action: {
              label: $localize`:@@admin.shell.inboxRetry:Réessayer`,
              onClick: (): void => {
                void this.inboxSummary.refresh();
              },
            },
          },
        ),
      );
      onCleanup((): void => this.toasts.dismiss(id));
    });
    const destroyRef: DestroyRef = inject<DestroyRef>(DestroyRef);
    // The sheet lives in the overlay container: a logout from it would leave it over the login page.
    destroyRef.onDestroy((): void => this.sheet?.close());
    this.watchWidth(destroyRef);
    this.watchScrollbar(destroyRef);
  }
  // #endregion

  // #region Methods
  /**
   * Method openSidebar
   * @method openSidebar
   *
   * @description
   * Shows the sidebar in a side sheet, over the page of a narrow window.
   *
   * @returns {void}
   */
  private openSidebar(): void {
    if (this.sheet) return;
    const sheet: DialogRef<unknown, unknown> = this.sheets.open(this.sidebarContent(), {
      side: 'left',
      // The close button stands on the line of the name, which leaves it the room (`AdminSidebarComponent`).
      class:
        'w-72 max-w-[85vw] gap-0 bg-surface p-0 *:data-[slot=dialog-close]:top-2.5 *:data-[slot=dialog-close]:right-2 pointer-coarse:*:data-[slot=dialog-close]:top-2',
      ariaLabel: $localize`:@@admin.shell.menu:Menu`,
    });
    this.sheet = sheet;
    sheet.closed.subscribe((): void => {
      this.sheet = null;
      this.sidebarState.closeSheet();
    });
  }

  /**
   * Method openPalette
   * @method openPalette
   *
   * @description
   * Opens the command palette from the sidebar's search entry. The side sheet closes first and gives the focus back to
   * the button of the page bar, where the palette then returns it.
   */
  protected openPalette(): void {
    if (!this.sheet) {
      this.palette().open();
      return;
    }
    this.sheet.closed.subscribe((): void => this.palette().open());
    this.sidebarState.closeSheet();
  }

  /**
   * Method openShortcuts
   * @method openShortcuts
   *
   * @description
   * Opens the keyboard shortcuts help chosen in the palette.
   */
  protected openShortcuts(): void {
    this.shortcuts().open();
  }

  /**
   * Method loadProjects
   * @method loadProjects
   *
   * @description
   * Refreshes the palette's projects each time it opens; a failed list leaves the group out.
   */
  protected loadProjects(): void {
    void this.projectNavigation.refresh();
  }

  /**
   * Method go
   * @method go
   *
   * @description
   * Opens an administration page chosen in the palette.
   *
   * @param {string} path - Absolute admin path.
   *
   * @returns {Promise<void>} Resolves after the navigation.
   */
  protected async go(path: string): Promise<void> {
    await this.router.navigateByUrl(path);
  }

  /**
   * Method openSite
   * @method openSite
   *
   * @description
   * Opens the public site in a new tab, keeping the administration open.
   */
  protected openSite(): void {
    this.document.defaultView?.open(this.siteHref, '_blank', 'noopener');
  }

  /**
   * Method logout
   * @method logout
   *
   * @description
   * Revokes the session before navigating to login. A failed revoke is reported in an error toast and
   * the administrator stays on the page to retry.
   *
   * @returns {Promise<void>} Resolves after the login navigation completes.
   */
  protected async logout(): Promise<void> {
    if (await this.session.logout()) {
      this.maintenancePreview.unmarkAdmin();
      await this.router.navigateByUrl('/admin/login');
    } else {
      this.toasts.error(
        $localize`:@@admin.shell.logoutFailed:La déconnexion n’a pas été confirmée. Réessayez.`,
      );
    }
  }

  /**
   * Method saveSidebar
   * @method saveSidebar
   *
   * @description
   * Remembers the sidebar width after a drag, a key press or a reset on the separator; a width not
   * measured yet is not saved.
   *
   * @param {number | undefined} width - Sidebar width in pixels.
   */
  protected saveSidebar(width: number | undefined): void {
    if (!width) return;
    this.sidebarWidth.set(Math.round(width));
    this.layouts.writePixels(ADMIN_SIDEBAR_LAYOUT, width);
  }

  /**
   * Method toggleShortcut
   * @method toggleShortcut
   *
   * @description
   * Collapses or expands the sidebar on `[` outside fields and dialogs, or opens its side sheet below 1024 px. The key is
   * matched on the character produced, Shift and Alt included (AZERTY layouts type `[` with AltGr or
   * Option); Ctrl and Cmd combinations are left to the browser, except Windows' AltGr, which reports
   * Ctrl and Alt together.
   *
   * @param {KeyboardEvent} event - Key press on the window.
   */
  protected toggleShortcut(event: KeyboardEvent): void {
    const target: Element | null = event.target instanceof Element ? event.target : null;
    const altGraph: boolean = event.getModifierState?.('AltGraph') ?? false;
    if (
      event.key !== '[' ||
      event.repeat ||
      event.defaultPrevented ||
      event.metaKey ||
      (event.ctrlKey && !altGraph) ||
      target?.closest(
        'input, textarea, select, [contenteditable], [role="dialog"], [role="alertdialog"]',
      )
    ) {
      return;
    }
    event.preventDefault();
    this.sidebarState.toggle();
  }

  /**
   * Method settleSidebar
   * @method settleSidebar
   *
   * @description
   * Ends the toggle's width transition once the sidebar's own flex basis has finished or been
   * cancelled; transitions of its entries bubble here and are ignored.
   *
   * @param {TransitionEvent} event - Transition end or cancel on the sidebar or one of its entries.
   */
  protected settleSidebar(event: TransitionEvent): void {
    if (event.target === event.currentTarget && event.propertyName === 'flex-basis') {
      this.sidebarState.settle();
    }
  }

  /**
   * Method skipToContent
   * @method skipToContent
   *
   * @description
   * Moves the focus to the page from the skip link, without changing the URL.
   *
   * @param {Event} event - Activation of the skip link.
   * @param {HTMLElement} page - Main landmark holding the page.
   */
  protected skipToContent(event: Event, page: HTMLElement): void {
    event.preventDefault();
    page.focus();
  }

  /**
   * Method resetSidebar
   * @method resetSidebar
   *
   * @description
   * Restores the default sidebar width (232 px) on a double click of the separator, then saves it.
   *
   * @param {ResizablePanelGroupDirective} group - Group of the sidebar and the page.
   * @param {ResizableHandleComponent} handle - Separator between them.
   */
  protected resetSidebar(
    group: ResizablePanelGroupDirective,
    handle: ResizableHandleComponent,
  ): void {
    const width: number = ADMIN_SIDEBAR_LAYOUT.pixels.default;
    group.resizePixels(handle, width - (group.pixelSizes()[0] ?? width));
    group.commit();
  }

  /**
   * Method watchWidth
   * @method watchWidth
   *
   * @description
   * Follows the narrow layout query until the layout is destroyed. The admin renders in the browser
   * only (D18); the optional calls cover environments without `matchMedia`.
   *
   * @param {DestroyRef} destroyRef - Lifetime of the layout, which removes the listener.
   */
  private watchWidth(destroyRef: DestroyRef): void {
    const query: MediaQueryList | undefined =
      this.document.defaultView?.matchMedia?.(ADMIN_NARROW_QUERY);
    if (!query) {
      return;
    }
    this.narrow.set(query.matches);
    const listener: (event: MediaQueryListEvent) => void = (event: MediaQueryListEvent): void => {
      this.narrow.set(event.matches);
      if (!event.matches) this.sidebarState.closeSheet();
    };
    query.addEventListener('change', listener);
    destroyRef.onDestroy(() => query.removeEventListener('change', listener));
  }

  /**
   * Method watchScrollbar
   * @method watchScrollbar
   *
   * @description
   * Marks `<html>` as the administration's document and keeps the window scrollbar's width in
   * `--admin-scrollbar` (0 px without a classic scrollbar): the right margin that keeps the page clear
   * of the scrollbar under the viewport-wide container. A phone adds to its window whatever overflows
   * the page: wider than any scrollbar, that room is not one. A `ResizeObserver` on `<html>` follows the
   * scrollbar coming and going and every window resize; both marks leave with the layout.
   *
   * @param {DestroyRef} destroyRef - Lifetime of the layout, which removes the marks.
   */
  private watchScrollbar(destroyRef: DestroyRef): void {
    const root: HTMLElement = this.document.documentElement;
    const view: Window | null = this.document.defaultView;
    root.setAttribute(ADMIN_DOCUMENT_ATTRIBUTE, '');
    const measure: () => void = (): void => {
      const width: number = root.clientWidth;
      if (!view || width === 0) return;
      const room: number = view.innerWidth - width;
      root.style.setProperty(
        ADMIN_SCROLLBAR_PROPERTY,
        `${room > 0 && room <= ADMIN_SCROLLBAR_LIMIT ? room : 0}px`,
      );
    };
    measure();
    const observer: ResizeObserver | undefined =
      typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    observer?.observe(root);
    destroyRef.onDestroy((): void => {
      observer?.disconnect();
      root.removeAttribute(ADMIN_DOCUMENT_ATTRIBUTE);
      root.style.removeProperty(ADMIN_SCROLLBAR_PROPERTY);
    });
  }
  // #endregion
}

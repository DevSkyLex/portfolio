import type { InboxFilter } from '@internal/contact-web-feature-admin/lib/models/inbox-filter/inbox-filter.interface';

import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  type Signal,
  type TemplateRef,
  type WritableSignal,
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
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
import { ActivatedRoute, Router, type ParamMap } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideCircleAlert, lucideX } from '@ng-icons/lucide';
import {
  type AdminMessage,
  AdminInboxStore,
  type AdminInboxStoreType,
  AdminMailStore,
  type AdminMailStoreType,
  AdminRepliesStore,
  type StoreError,
} from '@vfortin/contact-web-data-access';
import {
  ALERT_IMPORTS,
  ButtonDirective,
  ConfirmDialogService,
  CountBadgeComponent,
  EMPTY_IMPORTS,
  KeyComponent,
  PAGE_HEADER_IMPORTS,
  ResizableHandleComponent,
  ResizableLayoutService,
  ResizablePanelDirective,
  ResizablePanelGroupDirective,
  SheetCloseDirective,
  SheetService,
  SheetTitleDirective,
  SkeletonDirective,
  TabsContentDirective,
  TabsDirective,
  TabsListDirective,
  TabsTriggerDirective,
  TileDirective,
  ToastService,
  TooltipDirective,
  restoreFocus,
  type DialogRef,
  type PanelSize,
} from '@vfortin/ui';
import { INBOX_FILTERS } from '@internal/contact-web-feature-admin/lib/constants/inbox-filters.constants';
import {
  INBOX_NARROW_QUERY,
  INBOX_PANES_LAYOUT,
} from '@internal/contact-web-feature-admin/lib/constants/inbox-layout.constants';
import { INBOX_READ_DELAY_MS } from '@internal/contact-web-feature-admin/lib/constants/inbox-read.constants';
import { INBOX_CONFLICT_MESSAGE } from '@internal/contact-web-feature-admin/lib/constants/inbox-toasts.constants';
import type { LeavablePage } from '@internal/contact-web-feature-admin/lib/http/guards/leave-mail-page/leave-mail-page.guard';
import type { InboxFilterKey } from '@internal/contact-web-feature-admin/lib/models/inbox-filter/inbox-filter-key.type';
import { InboxConversationService } from '@internal/contact-web-feature-admin/lib/services/inbox-conversation/inbox-conversation.service';
import { MessageDetailComponent } from '@internal/contact-web-feature-admin/lib/ui/components/message-detail/message-detail.component';
import { MessageRepliesComponent } from '@internal/contact-web-feature-admin/lib/ui/components/message-replies/message-replies.component';
import { MessageListDataviewComponent } from '@internal/contact-web-feature-admin/lib/ui/dataviews/message-list-dataview/message-list-dataview.component';
import { ReplyFormComponent } from '@internal/contact-web-feature-admin/lib/ui/forms/reply-form/reply-form.component';
import {
  inboxFilterOf,
  inboxFilterQuery,
} from '@internal/contact-web-feature-admin/lib/utils/inbox-filter-query/inbox-filter-query.utils';

/**
 * Component AdminInboxPageComponent
 * @class AdminInboxPageComponent
 *
 * @description
 * Administrator inbox (D36): owns the inbox store, the status filter (kept in the `status` query
 * parameter), the open message, marking it read once shown, the mail-client shortcuts, the deletion
 * confirmation and the outcome toasts; the list and the reading pane only render. The replies and the
 * texts being written belong to `InboxConversationService`, and leaving the page with one asks first.
 * Wide screens show the list on the page and the message on a tile beside it, over its whole height,
 * split by a separator that shows under the pointer or the focus and whose position is remembered per
 * viewer; below 1024 px the list fills the page and a message opens in a right sheet.
 */
@Component({
  selector: 'contact-admin-inbox-page',
  imports: [
    ALERT_IMPORTS,
    ButtonDirective,
    CountBadgeComponent,
    EMPTY_IMPORTS,
    KeyComponent,
    MessageDetailComponent,
    MessageListDataviewComponent,
    MessageRepliesComponent,
    NgIcon,
    NgTemplateOutlet,
    PAGE_HEADER_IMPORTS,
    ReplyFormComponent,
    ResizableHandleComponent,
    ResizablePanelDirective,
    ResizablePanelGroupDirective,
    SheetCloseDirective,
    SheetTitleDirective,
    SkeletonDirective,
    TabsContentDirective,
    TabsDirective,
    TabsListDirective,
    TabsTriggerDirective,
    TileDirective,
    TooltipDirective,
  ],
  templateUrl: './admin-inbox-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AdminInboxStore, AdminRepliesStore, AdminMailStore, InboxConversationService],
  host: {
    // One window high beside the sidebar, where each pane scrolls; below 1024 px the page fills the
    // room under the layout's top bar and grows with the list.
    class: 'flex min-w-0 flex-1 flex-col @min-[1024px]:h-dvh @min-[1024px]:flex-none',
    '(window:keydown)': 'shortcut($event)',
    '(window:beforeunload)': 'beforeUnload($event)',
  },
})
export class AdminInboxPageComponent implements LeavablePage {
  // #region Properties
  /**
   * Property store
   * @readonly
   *
   * @description
   * Page-scoped inbox store that owns the active filter, loaded messages, and mutation state.
   *
   * @type {AdminInboxStoreType}
   */
  protected readonly store: AdminInboxStoreType = inject<AdminInboxStoreType>(AdminInboxStore);

  /**
   * Property mail
   * @readonly
   *
   * @description
   * Templates and addresses of the replies.
   *
   * @type {AdminMailStoreType}
   */
  protected readonly mail: AdminMailStoreType = inject<AdminMailStoreType>(AdminMailStore);

  /**
   * Property conversation
   * @readonly
   *
   * @description
   * Replies of the message on screen, the one being written and the texts kept for the others.
   *
   * @type {InboxConversationService}
   */
  protected readonly conversation: InboxConversationService =
    inject<InboxConversationService>(InboxConversationService);

  /**
   * Property app
   * @readonly
   *
   * @description
   * Renders within the press that opens a reply.
   *
   * @type {ApplicationRef}
   */
  private readonly app: ApplicationRef = inject<ApplicationRef>(ApplicationRef);

  /**
   * Property host
   * @readonly
   *
   * @description
   * Page element, used to move the focus to the row picked with the keyboard, or left by a removed one.
   *
   * @type {ElementRef<HTMLElement>}
   */
  private readonly host: ElementRef<HTMLElement> = inject<ElementRef<HTMLElement>>(ElementRef);

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Injector of the render hook that restores the focus after a write.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);

  /**
   * Property document
   * @readonly
   *
   * @description
   * Document whose window answers the narrow layout query and which knows the focused element.
   *
   * @type {Document}
   */
  private readonly document: Document = inject<Document>(DOCUMENT);

  /**
   * Property route
   * @readonly
   *
   * @description
   * Inbox route whose query parameters hold the selected filter tab.
   *
   * @type {ActivatedRoute}
   */
  private readonly route: ActivatedRoute = inject<ActivatedRoute>(ActivatedRoute);

  /**
   * Property router
   * @readonly
   *
   * @description
   * Writes the selected filter tab to the URL.
   *
   * @type {Router}
   */
  private readonly router: Router = inject<Router>(Router);

  /**
   * Property confirmDialog
   * @readonly
   *
   * @description
   * Asks for confirmation before a deletion.
   *
   * @type {ConfirmDialogService}
   */
  private readonly confirmDialog: ConfirmDialogService =
    inject<ConfirmDialogService>(ConfirmDialogService);

  /**
   * Property toasts
   * @readonly
   *
   * @description
   * Reports the outcome of each status change or deletion in the layout's toaster.
   *
   * @type {ToastService}
   */
  private readonly toasts: ToastService = inject<ToastService>(ToastService);

  /**
   * Property sheets
   * @readonly
   *
   * @description
   * Opens the reading sheet on narrow screens.
   *
   * @type {SheetService}
   */
  private readonly sheets: SheetService = inject<SheetService>(SheetService);

  /**
   * Property reading
   * @readonly
   *
   * @description
   * Content of the reading sheet: the open message with its title bar.
   */
  private readonly reading: Signal<TemplateRef<unknown>> =
    viewChild.required<TemplateRef<unknown>>('reading');

  /**
   * Property replyForm
   * @readonly
   *
   * @description
   * Reply open under the message, in the pane or in the sheet.
   *
   * @type {Signal<ReplyFormComponent | undefined>}
   */
  protected readonly replyForm: Signal<ReplyFormComponent | undefined> =
    viewChild<ReplyFormComponent>(ReplyFormComponent);

  /**
   * Property sheet
   * @readonly
   *
   * @description
   * Open reading sheet, `null` while it is closed; picking another row never stacks a second one, and
   * a row is marked current on narrow screens only while it is open.
   *
   * @type {WritableSignal<DialogRef<unknown> | null>}
   */
  private readonly sheet: WritableSignal<DialogRef<unknown> | null> =
    signal<DialogRef<unknown> | null>(null);

  /**
   * Property narrow
   * @readonly
   *
   * @description
   * Whether the page is below the two-pane breakpoint; `false` where `matchMedia` is unavailable.
   *
   * @type {WritableSignal<boolean>}
   */
  protected readonly narrow: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property layouts
   * @readonly
   *
   * @description
   * Per-viewer storage of the split between the list and the reading pane.
   *
   * @type {ResizableLayoutService}
   */
  private readonly layouts: ResizableLayoutService =
    inject<ResizableLayoutService>(ResizableLayoutService);

  /**
   * Property panesLayout
   * @readonly
   *
   * @description
   * Default split, bounds and storage key of the two panes.
   */
  protected readonly panesLayout: typeof INBOX_PANES_LAYOUT = INBOX_PANES_LAYOUT;

  /**
   * Property listWidth
   * @readonly
   *
   * @description
   * Last message list width in pixels, read from storage before the first render so the list starts
   * at its remembered width (380 px by default, or after a percentage layout stored before), and kept
   * in step with each save so panes created again (after an empty filter) reuse it.
   *
   * @type {WritableSignal<number>}
   */
  protected readonly listWidth: WritableSignal<number> = signal<number>(
    this.layouts.readPixels(INBOX_PANES_LAYOUT),
  );

  /**
   * Property listDefault
   * @readonly
   *
   * @description
   * Message list width bound to its pane and to its loading rows, as a pixel size; the reading pane
   * takes the rest.
   *
   * @type {Signal<PanelSize>}
   */
  protected readonly listDefault: Signal<PanelSize> = computed<PanelSize>(
    (): PanelSize => `${this.listWidth()}px` as const,
  );

  /**
   * Property selectedId
   * @readonly
   *
   * @description
   * Message opened in the reading pane; `null` until the administrator picks one.
   *
   * @type {WritableSignal<string | null>}
   */
  private readonly selectedId: WritableSignal<string | null> = signal<string | null>(null);

  /**
   * Property selected
   * @readonly
   *
   * @description
   * Message shown in the reading pane: the picked one while it is still listed, otherwise the first of
   * the page, so a filter change, a status change or a deletion never leaves the pane empty.
   */
  protected readonly selected: Signal<AdminMessage | undefined> = computed<
    AdminMessage | undefined
  >(() => {
    const messages: readonly AdminMessage[] = this.store.messages();
    return messages.find((m) => m.id === this.selectedId()) ?? messages[0];
  });

  /**
   * Property shown
   * @readonly
   *
   * @description
   * Message on screen: the one of the reading pane, or on narrow screens the one of the open sheet
   * only, since no message shows while the sheet is closed.
   */
  private readonly shown: Signal<AdminMessage | undefined> = computed<AdminMessage | undefined>(
    () => (this.narrow() && !this.sheet() ? undefined : this.selected()),
  );

  /**
   * Property currentId
   * @readonly
   *
   * @description
   * Row marked current in the list (`aria-current`, selected surface): the message on screen.
   */
  protected readonly currentId: Signal<string | null> = computed<string | null>(
    () => this.shown()?.id ?? null,
  );

  /**
   * Property busy
   * @readonly
   *
   * @description
   * Whether the actions on the message on screen wait: a write runs, or its reply is leaving, and the version that
   * they would send is about to change.
   *
   * @type {Signal<boolean>}
   */
  protected readonly busy: Signal<boolean> = computed<boolean>(
    (): boolean => this.store.writing() || this.conversation.sending(),
  );

  /**
   * Property unreadShownId
   * @readonly
   *
   * @description
   * Message on screen while it is still received, `null` otherwise; a string, so a reload that
   * returns the same message does not restart its reading delay.
   */
  private readonly unreadShownId: Signal<string | null> = computed<string | null>(() => {
    const message: AdminMessage | undefined = this.shown();
    return message?.status === 'received' ? message.id : null;
  });

  /**
   * Property readAttempts
   * @readonly
   *
   * @description
   * Messages already marked read automatically, or tried: each is sent once per page visit, so a
   * failed or refused read never repeats in a loop.
   *
   * @type {Set<string>}
   */
  private readonly readAttempts: Set<string> = new Set<string>();

  /**
   * Property filterKey
   * @readonly
   *
   * @description
   * Selected status filter tab; the store's `null` status is the "Tous" filter.
   *
   * @type {Signal<InboxFilterKey>}
   */
  protected readonly filterKey: Signal<InboxFilterKey> = computed<InboxFilterKey>(
    () => this.store.status() ?? 'all',
  );

  /**
   * Property filters
   * @readonly
   *
   * @description
   * Status filters of the page header tabs.
   *
   * @type {typeof INBOX_FILTERS}
   */
  protected readonly filters: typeof INBOX_FILTERS = INBOX_FILTERS;

  /**
   * Property filter
   * @readonly
   *
   * @description
   * Selected status filter: its empty-state title ("Aucun message non lu", …) and its list name. The
   * store status always names one; the first ("Tous") stands in otherwise, as for an unknown URL.
   *
   * @type {Signal<InboxFilter>}
   */
  protected readonly filter: Signal<InboxFilter> = computed<InboxFilter>(
    () =>
      this.filters.find((filter) => filter.key === this.filterKey()) ??
      (INBOX_FILTERS[0] as InboxFilter),
  );

  /**
   * Property total
   * @readonly
   *
   * @description
   * Messages of every status beside the heading, whatever the tab, as the project list counts every
   * project; `null` (no figure) until known, never a false zero.
   *
   * @type {Signal<number | null>}
   */
  protected readonly total: Signal<number | null> = computed<number | null>(() =>
    this.store.allTotal(),
  );

  /**
   * Property unreadCount
   * @readonly
   *
   * @description
   * Count on the "Non lus" tab: the list total once the unread list has loaded, which is the freshest
   * figure, less the rows read since then and still kept on screen; otherwise the owner's unread
   * summary shared with the sidebar (`null` while unknown).
   *
   * @type {Signal<number | null>}
   */
  protected readonly unreadCount: Signal<number | null> = computed<number | null>(() =>
    this.store.status() === 'received' && this.store.loadCallState().status === 'success'
      ? this.store.total() - this.store.outdated()
      : this.store.unread(),
  );

  /**
   * Property plurals
   * @readonly
   *
   * @description
   * Plural rules of the build locale, which choose the unit after the heading count: French takes the
   * singular for zero and one message, English for one only.
   *
   * @type {Intl.PluralRules}
   */
  private readonly plurals: Intl.PluralRules = new Intl.PluralRules(inject<string>(LOCALE_ID));

  /**
   * Property totalLabel
   * @readonly
   *
   * @description
   * Spoken unit after the message count of the heading, in the plural form of the build locale.
   *
   * @type {Signal<string>}
   */
  protected readonly totalLabel: Signal<string> = computed<string>(() =>
    this.plurals.select(this.total() ?? 0) === 'one'
      ? $localize`:@@admin.inbox.total.one:message`
      : $localize`:@@admin.inbox.total.other:messages`,
  );

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icons of the load failure notice and the sheet's close button; the empty state takes the
   * icon of its filter.
   */
  protected readonly icons: {
    readonly close: typeof lucideX;
    readonly error: typeof lucideCircleAlert;
  } = {
    close: lucideX,
    error: lucideCircleAlert,
  } as const;
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Starts the initial inbox request on the filter tab named by the URL, follows the query parameters
   * (Back, Forward, the sidebar link) and the two-pane breakpoint, shows the conversation of the message on
   * screen, and marks a received message read once it has stayed there for `INBOX_READ_DELAY_MS`.
   */
  public constructor() {
    void this.store.filter(inboxFilterOf(this.route.snapshot.queryParamMap).status);
    // The first emission repeats the snapshot, and the URL written by `applyFilter` comes back here:
    // both name the tab already loaded and are ignored.
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params: ParamMap): void => {
      const filter: InboxFilter = inboxFilterOf(params);
      if (filter.key !== this.filterKey()) void this.store.filter(filter.status);
    });
    this.watchWidth(inject<DestroyRef>(DestroyRef));
    effect((): void => {
      const id: string | null = this.currentId();
      untracked((): void => this.conversation.show(id));
    });
    effect((onCleanup: (cleanup: () => void) => void): void => {
      const id: string | null = this.unreadShownId();
      // While a write runs the delay waits for it: the effect runs again once it settles. A reply on its way
      // marks its message read by itself.
      if (id === null || this.readAttempts.has(id) || this.busy()) return;
      const timer: ReturnType<typeof setTimeout> = setTimeout(
        () => void this.autoRead(id),
        INBOX_READ_DELAY_MS,
      );
      onCleanup(() => clearTimeout(timer));
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method applyFilter
   * @method applyFilter
   *
   * @description
   * Loads the filter tab chosen in the page header (Enter or Space, since the tabs activate manually)
   * and writes it to the URL in place of the current history entry, as the project list does; a tab
   * set always keeps one tab selected.
   *
   * @param {unknown} key - New tab value.
   */
  protected applyFilter(key: unknown): void {
    const filter: InboxFilter | undefined = this.filters.find((candidate) => candidate.key === key);
    if (filter && filter.key !== this.filterKey()) {
      void this.store.filter(filter.status);
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: inboxFilterQuery(filter.key),
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    }
  }

  /**
   * Method showAll
   * @method showAll
   *
   * @description
   * Leaves an empty filter for the whole inbox. The button pressed leaves with the empty state: the focus goes to
   * the tab now selected.
   */
  protected showAll(): void {
    this.applyFilter('all');
    restoreFocus(this.host.nativeElement, '[role="tab"][aria-selected="true"]', this.injector);
  }

  /**
   * Method reload
   * @method reload
   *
   * @description
   * Reads the list again after a failure. The button pressed leaves with its alert: the focus goes to that of the
   * next failure, else to the list.
   *
   * @returns {Promise<void>} Resolves once the list is read.
   */
  protected async reload(): Promise<void> {
    await this.store.load();
    if (this.store.loadCallState().error) {
      restoreFocus(this.host.nativeElement, '[data-slot="alert"] button', this.injector);
    } else {
      this.keepFocus(0);
    }
  }

  /**
   * Method select
   * @method select
   *
   * @description
   * Opens a message in the reading pane, or in the reading sheet on narrow screens.
   *
   * @param {AdminMessage} message - Message picked in the list.
   */
  protected select(message: AdminMessage): void {
    this.open(message.id);
    if (this.narrow() && !this.sheet()) {
      const sheet: DialogRef<unknown, unknown> = this.sheets.open(this.reading(), {
        side: 'right',
        // A stable name: J and K change the message, and so the visible title, inside the open sheet.
        ariaLabel: $localize`:@@admin.inbox.sheet.label:Lecture du message`,
        showClose: false,
        // The title takes the focus: the close button would open its tooltip on arrival.
        autoFocus: 'first-heading',
        closeOnEscape: false,
        class: 'max-w-[640px] gap-0 p-0',
      });
      this.sheet.set(sheet);
      // Escape belongs first to the menu of the message, which closes on it but lets the key go on to the sheet.
      sheet.keydownEvents.subscribe((event: KeyboardEvent): void => {
        if (event.key === 'Escape' && !event.defaultPrevented) {
          sheet.close(undefined, { focusOrigin: 'keyboard' });
        }
      });
      sheet.closed.subscribe(() => this.sheet.set(null));
    }
  }

  /**
   * Method reply
   * @method reply
   *
   * @description
   * Opens a reply under the message, or the draft kept for it, and puts the caret in its text. The form is
   * rendered within the press: Safari on iPhone shows its keyboard only for a focus given during it.
   *
   * @param {AdminMessage} message - Message on screen.
   */
  protected reply(message: AdminMessage): void {
    if (!this.conversation.writing()) {
      // Picked from now on: a message that arrives meanwhile does not take its place in the pane.
      this.selectedId.set(message.id);
      this.conversation.compose(message);
      this.app.tick();
    }
    this.replyForm()?.reveal();
  }

  /**
   * Method send
   * @method send
   *
   * @description
   * Sends the reply being written. A refusal may show that the message has left the list, and the sheet with it.
   *
   * @param {AdminMessage} message - Message on screen.
   *
   * @returns {Promise<void>} Resolves once the outcome is reported.
   */
  protected async send(message: AdminMessage): Promise<void> {
    const place: number = this.placeOf(message.id);
    await this.conversation.send(message);
    this.followList(message.id, place);
  }

  /**
   * Method copyAddress
   * @method copyAddress
   *
   * @description
   * Copies the address of the visitor, for a computer where no program opens mail links.
   *
   * @param {AdminMessage} message - Message on screen.
   *
   * @returns {Promise<void>} Resolves once the outcome is reported.
   */
  protected async copyAddress(message: AdminMessage): Promise<void> {
    try {
      await this.document.defaultView?.navigator.clipboard.writeText(message.email);
      this.toasts.success($localize`:@@admin.inbox.toast.addressCopied:Adresse copiée.`);
    } catch {
      this.toasts.error(
        $localize`:@@admin.inbox.toast.addressNotCopied:L’adresse n’a pas été copiée.`,
        { description: message.email },
      );
    }
  }

  /**
   * Method canLeave
   * @method canLeave
   *
   * @description
   * Asks before the router leaves the page with a reply that is not sent (`leaveMailPage`).
   *
   * @returns {Promise<boolean>} Whether to leave.
   */
  public canLeave(): Promise<boolean> {
    return this.conversation.canLeave();
  }

  /**
   * Method beforeUnload
   * @method beforeUnload
   *
   * @description
   * Asks the browser to confirm leaving with a reply that is not sent.
   *
   * @param {BeforeUnloadEvent} event - Unload event.
   */
  protected beforeUnload(event: BeforeUnloadEvent): void {
    if (this.conversation.unsaved()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  /**
   * Method archive
   * @method archive
   *
   * @description
   * Archives the message and reports the outcome.
   *
   * @param {AdminMessage} message - Received or read message.
   *
   * @returns {Promise<void>} Resolves once the outcome is reported.
   */
  protected async archive(message: AdminMessage): Promise<void> {
    const place: number = this.placeOf(message.id);
    await this.store.archive(message);
    this.report(
      $localize`:@@admin.inbox.toast.archived:Message archivé.`,
      $localize`:@@admin.inbox.toast.archiveFailed:Le message n’a pas été archivé.`,
    );
    this.keepFocus(place, message.id);
  }

  /**
   * Method remove
   * @method remove
   *
   * @description
   * Deletes the message once the administrator confirms, told of the replies and of the draft that go with it;
   * deletion cannot be undone.
   *
   * @param {AdminMessage} message - Message selected for permanent erasure.
   *
   * @returns {Promise<void>} Resolves once the outcome is reported, or at once on cancel.
   */
  protected async remove(message: AdminMessage): Promise<void> {
    const confirmed: boolean = await this.confirmDialog.confirm({
      title: $localize`:@@admin.inbox.delete.title:Supprimer ce message\u00a0?`,
      description: this.removalOf(message),
      confirmLabel: $localize`:@@admin.inbox.delete.confirm:Supprimer`,
      tone: 'danger',
    });
    if (confirmed) {
      const place: number = this.placeOf(message.id);
      await this.store.remove(message);
      const error: StoreError | null = this.store.writeCallState().error;
      // Deleted elsewhere already, its draft has nothing left to answer either.
      if (!error || error.status === 404) this.conversation.forget(message.id);
      this.report(
        $localize`:@@admin.inbox.toast.deleted:Message supprimé.`,
        $localize`:@@admin.inbox.toast.deleteFailed:Le message n’a pas été supprimé.`,
      );
      this.keepFocus(place, message.id);
    }
  }

  /**
   * Method removalOf
   * @method removalOf
   *
   * @description
   * What the deletion of a message erases.
   *
   * @param {AdminMessage} message - Message selected for permanent erasure.
   *
   * @returns {string} Sentences of the confirmation.
   */
  private removalOf(message: AdminMessage): string {
    const erased: string =
      message.answeredAt === null
        ? $localize`:@@admin.inbox.delete.description:Le message de ${message.name}:name: sera effacé définitivement. Cette action ne peut pas être annulée.`
        : $localize`:@@admin.inbox.delete.conversation:Le message de ${message.name}:name: et vos réponses seront effacés définitivement. Cette action ne peut pas être annulée.`;
    return this.conversation.drafts().has(message.id)
      ? `${erased} ${$localize`:@@admin.inbox.delete.draft:Votre brouillon sera perdu aussi.`}`
      : erased;
  }

  /**
   * Method savePanes
   * @method savePanes
   *
   * @description
   * Remembers the list width after a drag, a key press or a reset on the separator; a width not
   * measured yet is not saved.
   *
   * @param {number | undefined} width - Message list width in pixels.
   */
  protected savePanes(width: number | undefined): void {
    if (!width) return;
    this.listWidth.set(Math.round(width));
    this.layouts.writePixels(INBOX_PANES_LAYOUT, width);
  }

  /**
   * Method resetPanes
   * @method resetPanes
   *
   * @description
   * Restores the default list width (380 px) on a double click of the separator, then saves it.
   *
   * @param {ResizablePanelGroupDirective} group - Group of the two panes.
   * @param {ResizableHandleComponent} handle - Separator between them.
   */
  protected resetPanes(
    group: ResizablePanelGroupDirective,
    handle: ResizableHandleComponent,
  ): void {
    const width: number = INBOX_PANES_LAYOUT.pixels.default;
    group.resizePixels(handle, width - (group.pixelSizes()[0] ?? width));
    group.commit();
  }

  /**
   * Method shortcut
   * @method shortcut
   *
   * @description
   * Mail-client keys on the reading pane: J / Down and K / Up move through the list, E archives the
   * open message (it is marked read by being shown, and the API has no way back to unread) and R answers the
   * one on screen. Keys typed anywhere in a form, with a modifier, already handled, or inside a menu, a list
   * box or a dialog other than the reading sheet are left alone, as are the arrows on the status tabs.
   *
   * @param {KeyboardEvent} event - Key pressed anywhere in the window.
   */
  protected shortcut(event: KeyboardEvent): void {
    const message: AdminMessage | undefined = this.selected();
    const key: string = event.key.toLowerCase();
    const target: Element | null = event.target instanceof Element ? event.target : null;
    const dialog: Element | null | undefined = target?.closest(
      '[role="dialog"], [role="alertdialog"]',
    );
    if (
      !message ||
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      target?.closest(
        'form, input, textarea, select, [contenteditable], [role="menu"], [role="listbox"]',
      ) ||
      (key.startsWith('arrow') && target?.closest('[role="tablist"]')) ||
      (dialog && !this.sheet()?.overlayRef.overlayElement.contains(dialog))
    ) {
      return;
    }
    if (key === 'j' || key === 'arrowdown') {
      this.move(message, 1);
    } else if (key === 'k' || key === 'arrowup') {
      this.move(message, -1);
    } else if (key === 'e' && message.status !== 'archived' && !this.busy()) {
      void this.archive(message);
    } else if (key === 'r' && this.shown()) {
      this.reply(message);
    } else {
      return;
    }
    event.preventDefault();
  }

  /**
   * Method move
   * @method move
   *
   * @description
   * Opens the next or previous message of the page and focuses its row, which also scrolls it into view;
   * while the reading sheet is open the focus stays in it and the sheet shows the new message.
   * Stays on the open message at either end of the list.
   *
   * @param {AdminMessage} from - Message currently open.
   * @param {number} step - 1 for the next message, -1 for the previous one.
   */
  private move(from: AdminMessage, step: number): void {
    const messages: readonly AdminMessage[] = this.store.messages();
    const next: AdminMessage | undefined =
      messages[messages.findIndex((m) => m.id === from.id) + step];
    if (next) {
      this.open(next.id);
      if (!this.sheet()) {
        this.host.nativeElement.querySelector<HTMLElement>(`#message-${next.id}`)?.focus();
      }
    }
  }

  /**
   * Method open
   * @method open
   *
   * @description
   * Makes a message the open one. Leaving another message reloads the page when it holds rows that no
   * longer match the filter (read on "Non lus"), which stayed only while they were being read.
   *
   * @param {string} id - Message to open.
   */
  private open(id: string): void {
    if (id !== this.selected()?.id && this.store.outdated() > 0) void this.store.load();
    this.selectedId.set(id);
  }

  /**
   * Method autoRead
   * @method autoRead
   *
   * @description
   * Marks a message read once it has been shown, with the version of its current row in `If-Match`.
   * Success is silent, since reading is not an action; a 412 is silent as well, the store has reloaded
   * the actual state; any other failure is reported in a toast and not retried, and a message deleted
   * elsewhere leaves the list.
   *
   * @param {string} id - Message shown for the reading delay.
   *
   * @returns {Promise<void>} Resolves once the outcome is applied.
   */
  private async autoRead(id: string): Promise<void> {
    const place: number = this.placeOf(id);
    const message: AdminMessage | undefined = this.store.messages()[place];
    if (message?.status !== 'received' || this.store.writing()) return;
    this.readAttempts.add(id);
    await this.store.markRead(message);
    const error: StoreError | null = this.store.writeCallState().error;
    if (error?.status === 404) await this.store.load();
    if (error && error.status !== 412) {
      this.reportFailure(
        error,
        $localize`:@@admin.inbox.toast.readFailed:Le message n’a pas été marqué comme lu.`,
      );
    }
    this.followList(id, place);
  }

  /**
   * Method report
   * @method report
   *
   * @description
   * Turns the last write's outcome into a toast. A reading sheet whose message left the list is closed,
   * so it never shows another message in its place.
   *
   * @param {string} success - Toast of a successful write.
   * @param {string} failure - Toast of a refused or failed write.
   */
  private report(success: string, failure: string): void {
    const error: StoreError | null = this.store.writeCallState().error;
    if (error) this.reportFailure(error, failure);
    else this.toasts.success(success);
    this.closeOrphanSheet();
  }

  /**
   * Method reportFailure
   * @method reportFailure
   *
   * @description
   * Toasts a failed write: a warning when the message was changed or deleted elsewhere, since the list has
   * been reloaded by then, else an error with the normalized cause.
   *
   * @param {StoreError} error - Failure of the write.
   * @param {string} failure - Toast of any other failure.
   */
  private reportFailure(error: StoreError, failure: string): void {
    if (error.status === 412) {
      this.toasts.warning(INBOX_CONFLICT_MESSAGE);
    } else if (error.status === 404) {
      this.toasts.warning(
        $localize`:@@admin.inbox.toast.gone:Ce message n’existe plus\u00a0: la liste a été rechargée.`,
      );
    } else {
      this.toasts.error(failure, { description: error.message });
    }
  }

  /**
   * Method keepFocus
   * @method keepFocus
   *
   * @description
   * Gives the keyboard a place after a write that lost it, since the row, the sheet or the button that
   * held the focus is gone: the open sheet, else the row of the message now shown, on narrow screens the
   * row that took the place of the written one, else the tab panel of an empty list. The buttons of the
   * reading pane do not keep the focus once they act on another message: a second press would archive
   * it unseen. A focus that the user moved elsewhere meanwhile stays there.
   *
   * @param {number} place - Position of the written message in the list before the write.
   * @param {string | null} id - Message written from the buttons of the pane, `null` for another cause.
   */
  private keepFocus(place: number, id: string | null = null): void {
    // A page left before the answer renders nothing more.
    if (this.injector.get<DestroyRef>(DestroyRef).destroyed) return;
    afterNextRender(
      {
        read: (): void => {
          const { activeElement, body }: Document = this.document;
          const replaced: boolean =
            id !== null &&
            this.selected()?.id !== id &&
            !!activeElement?.closest('contact-message-detail');
          if (activeElement && activeElement !== body && !replaced) return;
          const messages: readonly AdminMessage[] = this.store.messages();
          const next: AdminMessage | undefined = this.narrow()
            ? messages[Math.min(Math.max(place, 0), messages.length - 1)]
            : this.selected();
          const target: HTMLElement | null | undefined = this.sheet()
            ? this.sheet()?.overlayRef.overlayElement.querySelector<HTMLElement>('[role="dialog"]')
            : this.host.nativeElement.querySelector<HTMLElement>(
                next ? `#message-${next.id}` : '[role="tabpanel"]',
              );
          target?.focus();
        },
      },
      { injector: this.injector },
    );
  }

  /**
   * Method placeOf
   * @method placeOf
   *
   * @description
   * Position of a message in the list; by its id, since a read or a reply replaces the row.
   *
   * @param {string} id - Message.
   *
   * @returns {number} Position, -1 when it is not listed.
   */
  private placeOf(id: string): number {
    return this.store.messages().findIndex((m) => m.id === id);
  }

  /**
   * Method followList
   * @method followList
   *
   * @description
   * After a write that may have read the list again (a conflict): the message may have left it, and the sheet or
   * the focus with it.
   *
   * @param {string} id - Message written.
   * @param {number} place - Its position in the list before the write.
   */
  private followList(id: string, place: number): void {
    this.closeOrphanSheet();
    if (this.placeOf(id) < 0) this.keepFocus(place);
  }

  /**
   * Method closeOrphanSheet
   * @method closeOrphanSheet
   *
   * @description
   * Closes a reading sheet whose message left the list, so it never shows another message in its
   * place.
   */
  private closeOrphanSheet(): void {
    const id: string | null = this.selectedId();
    const sheet: DialogRef<unknown> | null = this.sheet();
    if (sheet && !this.store.messages().some((m) => m.id === id)) {
      sheet.close();
    }
  }

  /**
   * Method watchWidth
   * @method watchWidth
   *
   * @description
   * Follows the two-pane breakpoint until the page is destroyed; widening the window closes the
   * reading sheet, since the second pane then shows the message. The admin renders in the browser only
   * (D18); the optional calls cover environments without `matchMedia`.
   *
   * @param {DestroyRef} destroyRef - Lifetime of the page, which removes the listener.
   */
  private watchWidth(destroyRef: DestroyRef): void {
    const query: MediaQueryList | undefined =
      this.document.defaultView?.matchMedia?.(INBOX_NARROW_QUERY);
    if (!query) {
      return;
    }
    this.narrow.set(query.matches);
    const listener: (event: MediaQueryListEvent) => void = (event: MediaQueryListEvent): void => {
      this.narrow.set(event.matches);
      if (!event.matches) {
        this.sheet()?.close();
      }
    };
    query.addEventListener('change', listener);
    destroyRef.onDestroy(() => {
      query.removeEventListener('change', listener);
      this.sheet()?.close();
    });
  }
  // #endregion
}

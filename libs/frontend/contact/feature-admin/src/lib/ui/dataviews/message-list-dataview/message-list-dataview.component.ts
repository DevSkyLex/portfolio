import {
  type ElementRef,
  type InputSignal,
  type OutputEmitterRef,
  type Signal,
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  LOCALE_ID,
  computed,
  effect,
  inject,
  input,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideChevronLeft, lucideChevronRight, lucideReply } from '@ng-icons/lucide';
import type { AdminMessage } from '@vfortin/contact-web-data-access';
import { BadgeDirective, ButtonDirective, ITEM_IMPORTS } from '@vfortin/ui';
import { MESSAGE_SUBJECTS } from '@internal/contact-web-feature-admin/lib/constants/message-subjects.constants';
import { relativeDate } from '@internal/contact-web-feature-admin/lib/utils/relative-date/relative-date.utils';

/**
 * Component MessageListDataviewComponent
 * @class MessageListDataviewComponent
 *
 * @description
 * Left pane of the two-pane inbox (D36): one `uiItem` row per message on three lines (sender and date,
 * subject, start of the message), edge to edge and apart by hairlines. The state stands after the sender: a dot in the colour of the
 * site for an unread row, whose sender is in semibold, or the arrow of a reply for an answered one, each with a
 * spoken label, so that it is neither colour nor shape alone. A row whose reply was started and not sent says so
 * at the end of its subject. The open row rests on the selected surface, one element that slides from row to row.
 * The pagination follows past one page, and another page or another filter starts at its first row. Selection and
 * paging go out through outputs; the page owns the stores.
 */
@Component({
  selector: 'contact-message-list-dataview',
  imports: [BadgeDirective, ButtonDirective, ITEM_IMPORTS, NgIcon],
  templateUrl: './message-list-dataview.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // `min-w-0` lets the rows shrink to the pane, so the time stays visible and the previews truncate.
  host: {
    class: 'flex min-h-0 min-w-0 flex-col',
  },
})
export class MessageListDataviewComponent {
  // #region Properties
  /**
   * Property messages
   * @readonly
   *
   * @description
   * Messages of the current page, in the order of the API.
   *
   * @type {InputSignal<readonly AdminMessage[]>}
   */
  public readonly messages: InputSignal<readonly AdminMessage[]> =
    input.required<readonly AdminMessage[]>();

  /**
   * Property label
   * @readonly
   *
   * @description
   * Accessible name of the list, after the selected filter tab ("Messages archivés", …).
   *
   * @type {InputSignal<string>}
   */
  public readonly label: InputSignal<string> = input.required<string>();

  /**
   * Property selectedId
   * @readonly
   *
   * @description
   * Identifier of the message shown in the reading pane or sheet, marked with `aria-current`; `null`
   * while none is shown.
   *
   * @type {InputSignal<string | null>}
   */
  public readonly selectedId: InputSignal<string | null> = input<string | null>(null);

  /**
   * Property drafts
   * @readonly
   *
   * @description
   * Messages with a reply started and not sent.
   *
   * @type {InputSignal<ReadonlySet<string>>}
   */
  public readonly drafts: InputSignal<ReadonlySet<string>> = input<ReadonlySet<string>>(
    new Set<string>(),
  );

  /**
   * Property page
   * @readonly
   *
   * @description
   * One-based current page.
   *
   * @type {InputSignal<number>}
   */
  public readonly page: InputSignal<number> = input<number>(1);

  /**
   * Property pages
   * @readonly
   *
   * @description
   * Page count; the pagination shows only past one page.
   *
   * @type {InputSignal<number>}
   */
  public readonly pages: InputSignal<number> = input<number>(1);

  /**
   * Property opened
   * @readonly
   *
   * @description
   * Message picked in the list.
   *
   * @type {OutputEmitterRef<AdminMessage>}
   */
  public readonly opened: OutputEmitterRef<AdminMessage> = output<AdminMessage>();

  /**
   * Property pageChange
   * @readonly
   *
   * @description
   * Page requested by the previous or next button.
   *
   * @type {OutputEmitterRef<number>}
   */
  public readonly pageChange: OutputEmitterRef<number> = output<number>();

  /**
   * Property current
   * @readonly
   *
   * @description
   * Place of the open message in the list, where the selected surface rests; -1 while none is shown.
   *
   * @type {Signal<number>}
   */
  protected readonly current: Signal<number> = computed<number>((): number => {
    const id: string | null = this.selectedId();
    return this.messages().findIndex((message: AdminMessage): boolean => message.id === id);
  });

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icons of the answered mark and of the pagination buttons.
   */
  protected readonly icons: {
    readonly answered: typeof lucideReply;
    readonly next: typeof lucideChevronRight;
    readonly previous: typeof lucideChevronLeft;
  } = { answered: lucideReply, next: lucideChevronRight, previous: lucideChevronLeft } as const;

  /**
   * Property subjects
   * @readonly
   *
   * @description
   * Localized labels of the message subjects.
   *
   * @type {typeof MESSAGE_SUBJECTS}
   */
  protected readonly subjects: typeof MESSAGE_SUBJECTS = MESSAGE_SUBJECTS;

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Build locale, which spells the reception dates.
   *
   * @type {string}
   */
  private readonly locale: string = inject<string>(LOCALE_ID);

  /**
   * Property document
   * @readonly
   *
   * @description
   * Document whose window scrolls the rows on narrow screens.
   *
   * @type {Document}
   */
  private readonly document: Document = inject<Document>(DOCUMENT);

  /**
   * Property pane
   * @readonly
   *
   * @description
   * Box of the rows, which scrolls by itself beside the message.
   *
   * @type {Signal<ElementRef<HTMLElement>>}
   */
  private readonly pane: Signal<ElementRef<HTMLElement>> =
    viewChild.required<ElementRef<HTMLElement>>('pane');

  /**
   * Property listed
   *
   * @description
   * Filter and page of the rows on screen, `null` before the first ones.
   *
   * @type {string | null}
   */
  private listed: string | null = null;
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Goes back to the first row, which is the open one, when the rows of another page or of another filter come.
   */
  public constructor() {
    effect((): void => {
      this.messages();
      untracked((): void => {
        const list: string = `${this.label()} ${this.page()}`;
        if (this.listed !== null && this.listed !== list) {
          this.pane().nativeElement.scrollTop = 0;
          this.document.defaultView?.scrollTo({ top: 0, behavior: 'instant' });
        }
        this.listed = list;
      });
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method turn
   * @method turn
   *
   * @description
   * Asks for another page. At either end the button stays in place, with the focus, and its press does nothing.
   *
   * @param {number} page - Page wanted.
   */
  protected turn(page: number): void {
    if (page >= 1 && page <= this.pages()) this.pageChange.emit(page);
  }

  /**
   * Method when
   * @method when
   *
   * @description
   * Reception date of a row, written as in the pane and in the conversation.
   *
   * @param {string} iso - ISO 8601 reception instant.
   *
   * @returns {string} The label.
   */
  protected when(iso: string): string {
    return relativeDate(iso, this.locale);
  }
  // #endregion
}

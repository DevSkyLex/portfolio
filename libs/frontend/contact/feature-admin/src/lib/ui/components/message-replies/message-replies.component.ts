import {
  type InputSignal,
  type OutputEmitterRef,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  LOCALE_ID,
  afterNextRender,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideCircleAlert, lucideClock, lucideReply } from '@ng-icons/lucide';
import type { AdminReply } from '@vfortin/contact-web-data-access';
import {
  ALERT_IMPORTS,
  AvatarDirective,
  AvatarFallbackDirective,
  BadgeDirective,
  ButtonDirective,
  SkeletonDirective,
  SpinnerComponent,
  restoreFocus,
} from '@vfortin/ui';
import { REPLY_DELAYS } from '@internal/contact-web-feature-admin/lib/constants/reply-delays.constants';
import { REPLY_FAILURES } from '@internal/contact-web-feature-admin/lib/constants/reply-failures.constants';
import { REPLY_STATUSES } from '@internal/contact-web-feature-admin/lib/constants/reply-statuses.constants';
import { relativeDate } from '@internal/contact-web-feature-admin/lib/utils/relative-date/relative-date.utils';
import { keepsSubject } from '@internal/contact-web-feature-admin/lib/utils/reply-subject/reply-subject.utils';

/**
 * Component MessageRepliesComponent
 * @class MessageRepliesComponent
 *
 * @description
 * Replies already written to the open message, oldest first, under its text and in the same form: who, the
 * state, the date and the text, with the subject only where it is another one. A reply that did not leave says
 * why and is sent again from here. It renders nothing without a reply: the page decides what to read, what a
 * retry asks first and what it reports.
 */
@Component({
  selector: 'contact-message-replies',
  imports: [
    ALERT_IMPORTS,
    AvatarDirective,
    AvatarFallbackDirective,
    BadgeDirective,
    ButtonDirective,
    NgIcon,
    SkeletonDirective,
    SpinnerComponent,
  ],
  templateUrl: './message-replies.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Out of the column of the message, whose gap would count it even without a reply.
  host: { class: 'contents' },
})
export class MessageRepliesComponent {
  // #region Properties
  /**
   * Property replies
   * @readonly
   *
   * @description
   * Replies of the open message, oldest first.
   *
   * @type {InputSignal<readonly AdminReply[]>}
   */
  public readonly replies: InputSignal<readonly AdminReply[]> =
    input.required<readonly AdminReply[]>();

  /**
   * Property subject
   * @readonly
   *
   * @description
   * Subject of the message in its own language, which the replies answer; `null` while unknown.
   *
   * @type {InputSignal<string | null>}
   */
  public readonly subject: InputSignal<string | null> = input<string | null>(null);

  /**
   * Property expected
   * @readonly
   *
   * @description
   * Whether the message has been answered: only then is a reading, or its failure, worth a mention.
   *
   * @type {InputSignal<boolean>}
   */
  public readonly expected: InputSignal<boolean> = input<boolean>(false);

  /**
   * Property loading
   * @readonly
   *
   * @description
   * Whether the replies are being read.
   *
   * @type {InputSignal<boolean>}
   */
  public readonly loading: InputSignal<boolean> = input<boolean>(false);

  /**
   * Property failed
   * @readonly
   *
   * @description
   * Whether the replies could not be read.
   *
   * @type {InputSignal<boolean>}
   */
  public readonly failed: InputSignal<boolean> = input<boolean>(false);

  /**
   * Property retryingId
   * @readonly
   *
   * @description
   * Reply being queued again, `null` for none; the other failed ones wait for it.
   *
   * @type {InputSignal<string | null>}
   */
  public readonly retryingId: InputSignal<string | null> = input<string | null>(null);

  /**
   * Property retryRequested
   * @readonly
   *
   * @description
   * "Réessayer" was pressed on a failed reply.
   *
   * @type {OutputEmitterRef<AdminReply>}
   */
  public readonly retryRequested: OutputEmitterRef<AdminReply> = output<AdminReply>();

  /**
   * Property reloadRequested
   * @readonly
   *
   * @description
   * "Réessayer" was pressed on the notice of a failed reading.
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly reloadRequested: OutputEmitterRef<void> = output<void>();

  /**
   * Property statuses
   * @readonly
   *
   * @description
   * Word and colour of each state.
   *
   * @type {typeof REPLY_STATUSES}
   */
  protected readonly statuses: typeof REPLY_STATUSES = REPLY_STATUSES;

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icons of a reply, of one still on its way and of a failure.
   */
  protected readonly icons: {
    readonly delay: typeof lucideClock;
    readonly error: typeof lucideCircleAlert;
    readonly reply: typeof lucideReply;
  } = { delay: lucideClock, error: lucideCircleAlert, reply: lucideReply } as const;

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Build locale, which spells the dates.
   *
   * @type {string}
   */
  private readonly locale: string = inject<string>(LOCALE_ID);

  /**
   * Property reloading
   *
   * @description
   * Whether the replies are being read again from the notice of a failed reading, whose button goes away.
   *
   * @type {boolean}
   */
  private reloading: boolean = false;
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Brings a reply that joins the conversation into view, by its head where its state stands, and gives the focus of
   * a button that has done its work to what it brought.
   */
  public constructor() {
    const host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const injector: Injector = inject<Injector>(Injector);
    let known: ReadonlySet<string> | null = null;
    effect((): void => {
      const ids: readonly string[] = this.replies().map(({ id }: AdminReply): string => id);
      const before: ReadonlySet<string> | null = known;
      known = this.loading() ? null : new Set<string>(ids);
      // The replies read with a message do not move it: it opens at its top.
      const added: string | undefined = before
        ? ids.find((id: string): boolean => !before.has(id))
        : undefined;
      if (!added) return;
      afterNextRender(
        {
          read: (): void =>
            host.querySelector(`#reply-${added}`)?.scrollIntoView({ block: 'start' }),
        },
        { injector },
      );
    });
    let retried: string | null = null;
    effect((): void => {
      const id: string | null = this.retryingId();
      if (id === null && retried !== null) restoreFocus(host, `#reply-${retried}`, injector);
      retried = id;
    });
    effect((): void => {
      if (this.loading() || !this.reloading) return;
      this.reloading = false;
      // The first reply, or the same button when the reading failed again.
      restoreFocus(host, 'li, button', injector);
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method moment
   * @method moment
   *
   * @description
   * Instant a reply carries: when it left, or when it was written until then.
   *
   * @param {AdminReply} reply - Reply shown.
   *
   * @returns {string} ISO 8601 instant.
   */
  protected moment(reply: AdminReply): string {
    return reply.sentAt ?? reply.createdAt;
  }

  /**
   * Method when
   * @method when
   *
   * @description
   * Date written as in the list and in the pane.
   *
   * @param {string} iso - ISO 8601 instant.
   *
   * @returns {string} The label.
   */
  protected when(iso: string): string {
    return relativeDate(iso, this.locale);
  }

  /**
   * Method otherSubject
   * @method otherSubject
   *
   * @description
   * Whether the subject of a reply needs a line: it is not the one of the message.
   *
   * @param {AdminReply} reply - Reply shown.
   *
   * @returns {boolean} `true` for another subject.
   */
  protected otherSubject(reply: AdminReply): boolean {
    const subject: string | null = this.subject();
    return subject !== null && !keepsSubject(reply.subject, subject);
  }

  /**
   * Method failure
   * @method failure
   *
   * @description
   * Why a failed reply did not leave.
   *
   * @param {AdminReply} reply - Failed reply.
   *
   * @returns {string} Sentence for the administrator.
   */
  protected failure(reply: AdminReply): string {
    return reply.failure
      ? REPLY_FAILURES[reply.failure]
      : $localize`:@@admin.inbox.replies.failure.unknown:Cette réponse n’est pas partie.`;
  }

  /**
   * Method delay
   * @method delay
   *
   * @description
   * Why a reply is still on its way, once a first attempt has failed.
   *
   * @param {AdminReply} reply - Queued reply.
   *
   * @returns {string | null} Sentence, or `null` before any failure.
   */
  protected delay(reply: AdminReply): string | null {
    return reply.failure ? REPLY_DELAYS[reply.failure] : null;
  }

  /**
   * Method retry
   * @method retry
   *
   * @description
   * Asks for a failed reply to be sent again, one at a time: a key press still reaches a button that is only
   * marked disabled.
   *
   * @param {AdminReply} reply - Failed reply.
   */
  protected retry(reply: AdminReply): void {
    if (this.retryingId() === null) this.retryRequested.emit(reply);
  }

  /**
   * Method reload
   * @method reload
   *
   * @description
   * Asks for the replies again after a failed reading.
   */
  protected reload(): void {
    this.reloading = true;
    this.reloadRequested.emit();
  }
  // #endregion
}

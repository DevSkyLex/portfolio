import { DatePipe, NgTemplateOutlet } from '@angular/common';
import {
  type InputSignal,
  type OutputEmitterRef,
  type Signal,
  type TemplateRef,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  LOCALE_ID,
  computed,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  lucideArchive,
  lucideCopy,
  lucideEllipsis,
  lucideMail,
  lucidePencil,
  lucideReply,
  lucideTrash2,
} from '@ng-icons/lucide';
import type { AdminMessage } from '@vfortin/contact-web-data-access';
import {
  AvatarDirective,
  AvatarFallbackDirective,
  ButtonDirective,
  DropdownMenuContentDirective,
  DropdownMenuItemDirective,
  DropdownMenuTriggerDirective,
  KbdDirective,
  TooltipDirective,
  restoreFocus,
} from '@vfortin/ui';
import { MESSAGE_LOCALES } from '@internal/contact-web-feature-admin/lib/constants/message-locales.constants';
import { MESSAGE_STATUSES } from '@internal/contact-web-feature-admin/lib/constants/message-statuses.constants';
import { MESSAGE_SUBJECTS } from '@internal/contact-web-feature-admin/lib/constants/message-subjects.constants';
import { initials } from '@internal/contact-web-feature-admin/lib/utils/initials/initials.utils';
import { relativeDate } from '@internal/contact-web-feature-admin/lib/utils/relative-date/relative-date.utils';

/**
 * Component MessageDetailComponent
 * @class MessageDetailComponent
 *
 * @description
 * Reading pane of the inbox (D36). What is done with the message stays in place at its head (archive, delete, the
 * rest in a menu) and the answer at its foot; between them scroll the subject as heading, the sender with the
 * date, the text on lines of about 68 characters with its details (status, language, automatic deletion) and the
 * conversation given as content. A message opens at its top. It has no ground of its own, since it rests on a
 * tile or in a sheet, and follows the width of that container, not of the page. Actions go out through outputs;
 * the page runs them on the stores, confirms the deletion and marks a received message read once it has been
 * shown.
 */
@Component({
  selector: 'contact-message-detail',
  imports: [
    AvatarDirective,
    AvatarFallbackDirective,
    ButtonDirective,
    DatePipe,
    DropdownMenuContentDirective,
    DropdownMenuItemDirective,
    DropdownMenuTriggerDirective,
    KbdDirective,
    NgIcon,
    NgTemplateOutlet,
    TooltipDirective,
  ],
  templateUrl: './message-detail.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The host stays out of the column of the tile or of the sheet, so that the article fills it.
  host: { class: 'contents' },
})
export class MessageDetailComponent {
  // #region Properties
  /**
   * Property message
   * @readonly
   *
   * @description
   * Message open in the pane.
   *
   * @type {InputSignal<AdminMessage>}
   */
  public readonly message: InputSignal<AdminMessage> = input.required<AdminMessage>();

  /**
   * Property writing
   * @readonly
   *
   * @description
   * Whether a status change, a deletion or a reply is in flight: the actions wait. They only say so
   * (`aria-disabled`): the page marks a message read on its own, and a disabled button would drop the
   * focus of a keyboard user who is on it.
   *
   * @type {InputSignal<boolean>}
   */
  public readonly writing: InputSignal<boolean> = input<boolean>(false);

  /**
   * Property composing
   * @readonly
   *
   * @description
   * Whether a reply is open in the content: `foot` takes the place of the button that opens it.
   *
   * @type {InputSignal<boolean>}
   */
  public readonly composing: InputSignal<boolean> = input<boolean>(false);

  /**
   * Property foot
   * @readonly
   *
   * @description
   * Actions of the open reply, kept in view under what scrolls.
   *
   * @type {InputSignal<TemplateRef<unknown> | null>}
   */
  public readonly foot: InputSignal<TemplateRef<unknown> | null> =
    input<TemplateRef<unknown> | null>(null);

  /**
   * Property draft
   * @readonly
   *
   * @description
   * Whether a text was kept for this message: the button takes it up again.
   *
   * @type {InputSignal<boolean>}
   */
  public readonly draft: InputSignal<boolean> = input<boolean>(false);

  /**
   * Property replyRequested
   * @readonly
   *
   * @description
   * "Répondre", or "Reprendre le brouillon", was pressed.
   *
   * @type {OutputEmitterRef<AdminMessage>}
   */
  public readonly replyRequested: OutputEmitterRef<AdminMessage> = output<AdminMessage>();

  /**
   * Property copyRequested
   * @readonly
   *
   * @description
   * "Copier l’adresse" was chosen in the menu.
   *
   * @type {OutputEmitterRef<AdminMessage>}
   */
  public readonly copyRequested: OutputEmitterRef<AdminMessage> = output<AdminMessage>();

  /**
   * Property archiveRequested
   * @readonly
   *
   * @description
   * "Archiver" was pressed.
   *
   * @type {OutputEmitterRef<AdminMessage>}
   */
  public readonly archiveRequested: OutputEmitterRef<AdminMessage> = output<AdminMessage>();

  /**
   * Property removeRequested
   * @readonly
   *
   * @description
   * "Supprimer" was pressed; the page asks for confirmation before deleting.
   *
   * @type {OutputEmitterRef<AdminMessage>}
   */
  public readonly removeRequested: OutputEmitterRef<AdminMessage> = output<AdminMessage>();

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icons of the message actions.
   */
  protected readonly icons: {
    readonly archive: typeof lucideArchive;
    readonly copy: typeof lucideCopy;
    readonly mail: typeof lucideMail;
    readonly more: typeof lucideEllipsis;
    readonly remove: typeof lucideTrash2;
    readonly reply: typeof lucideReply;
    readonly resume: typeof lucidePencil;
  } = {
    archive: lucideArchive,
    copy: lucideCopy,
    mail: lucideMail,
    more: lucideEllipsis,
    remove: lucideTrash2,
    reply: lucideReply,
    resume: lucidePencil,
  } as const;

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
   * Property statuses
   * @readonly
   *
   * @description
   * Sentence for each message status.
   *
   * @type {typeof MESSAGE_STATUSES}
   */
  protected readonly statuses: typeof MESSAGE_STATUSES = MESSAGE_STATUSES;

  /**
   * Property locales
   * @readonly
   *
   * @description
   * Sentence naming the sender's site language, in the admin's language.
   *
   * @type {typeof MESSAGE_LOCALES}
   */
  protected readonly locales: typeof MESSAGE_LOCALES = MESSAGE_LOCALES;

  /**
   * Property initials
   * @readonly
   *
   * @description
   * Avatar fallback initials of the sender.
   *
   * @type {typeof initials}
   */
  protected readonly initials: typeof initials = initials;

  /**
   * Property label
   * @readonly
   *
   * @description
   * Accessible name of the article, after its sender.
   *
   * @type {Signal<string>}
   */
  protected readonly label: Signal<string> = computed<string>(
    (): string => $localize`:@@admin.inbox.detail.label:Message de ${this.message().name}:name:`,
  );

  /**
   * Property mailto
   * @readonly
   *
   * @description
   * Link that opens the mail program on the sender's address. The visitor typed it: what such a link reads as another
   * field, a copy to somebody else for one, stays a part of the address.
   *
   * @type {Signal<string>}
   */
  protected readonly mailto: Signal<string> = computed<string>(
    (): string => `mailto:${encodeURIComponent(this.message().email).replaceAll('%40', '@')}`,
  );

  /**
   * Property id
   * @readonly
   *
   * @description
   * Message on screen, whatever its version: marking it read or answering it is not opening another one.
   *
   * @type {Signal<string>}
   */
  private readonly id: Signal<string> = computed<string>((): string => this.message().id);

  /**
   * Property scroll
   * @readonly
   *
   * @description
   * Part of the pane that scrolls.
   *
   * @type {Signal<ElementRef<HTMLElement> | undefined>}
   */
  private readonly scroll: Signal<ElementRef<HTMLElement> | undefined> =
    viewChild<ElementRef<HTMLElement>>('scroll');

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Build locale, which spells the date.
   *
   * @type {string}
   */
  private readonly locale: string = inject<string>(LOCALE_ID);
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Shows each message from its top, and gives the focus of a reply that closes to the button that comes back in
   * its place.
   */
  public constructor() {
    const host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const injector: Injector = inject<Injector>(Injector);
    let composed: string | null = null;
    effect((): void => {
      this.id();
      const scroll: HTMLElement | undefined = this.scroll()?.nativeElement;
      if (scroll) scroll.scrollTop = 0;
    });
    effect((): void => {
      const id: string = this.id();
      const composing: boolean = this.composing();
      if (!composing && composed === id) {
        restoreFocus(host, '[data-slot="message-foot"] button', injector);
      }
      composed = composing ? id : null;
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method when
   * @method when
   *
   * @description
   * Date written as in the list and in the conversation.
   *
   * @param {string} iso - ISO 8601 instant.
   *
   * @returns {string} The label.
   */
  protected when(iso: string): string {
    return relativeDate(iso, this.locale);
  }

  /**
   * Method request
   * @method request
   *
   * @description
   * Asks the page for an action on the open message, unless a write is in flight: a key press still
   * reaches a button that is only marked disabled.
   *
   * @param {OutputEmitterRef<AdminMessage>} action - Output of the pressed button.
   */
  protected request(action: OutputEmitterRef<AdminMessage>): void {
    if (!this.writing()) action.emit(this.message());
  }
  // #endregion
}

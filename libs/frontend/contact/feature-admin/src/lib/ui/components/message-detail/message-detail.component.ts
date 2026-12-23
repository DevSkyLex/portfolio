import { DatePipe } from '@angular/common';
import {
  type InputSignal,
  type OutputEmitterRef,
  type Signal,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideArchive, lucideReply, lucideTrash2 } from '@ng-icons/lucide';
import type { AdminMessage } from '@vfortin/contact-web-data-access';
import {
  AvatarDirective,
  AvatarFallbackDirective,
  ButtonDirective,
  TooltipDirective,
} from '@vfortin/ui';
import { MESSAGE_LOCALES } from '@internal/contact-web-feature-admin/lib/constants/message-locales.constants';
import { MESSAGE_STATUSES } from '@internal/contact-web-feature-admin/lib/constants/message-statuses.constants';
import { MESSAGE_SUBJECTS } from '@internal/contact-web-feature-admin/lib/constants/message-subjects.constants';
import { initials } from '@internal/contact-web-feature-admin/lib/utils/initials/initials.utils';

/**
 * Component MessageDetailComponent
 * @class MessageDetailComponent
 *
 * @description
 * Reading pane of the inbox (D36): a sticky action bar (reply, archive, delete at the end), the
 * subject as heading, the sender with the full date, the text of the message, then its details
 * (status, language, automatic deletion) in one quiet block. The whole message keeps one reading
 * measure of 70 characters, and follows the width of its own pane or sheet, not of the page. Actions
 * go out through outputs; the page runs them on the store, confirms the deletion and marks a received
 * message read once it has been shown.
 */
@Component({
  selector: 'contact-message-detail',
  imports: [
    AvatarDirective,
    AvatarFallbackDirective,
    ButtonDirective,
    DatePipe,
    NgIcon,
    TooltipDirective,
  ],
  templateUrl: './message-detail.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The host stays out of the inbox grid so the article is the grid item, as before the split.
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
   * Whether a status change or deletion is in flight: the actions wait. They only say so
   * (`aria-disabled`): the page marks a message read on its own, and a disabled button would drop the
   * focus of a keyboard user who is on it.
   *
   * @type {InputSignal<boolean>}
   */
  public readonly writing: InputSignal<boolean> = input<boolean>(false);

  /**
   * Property surface
   * @readonly
   *
   * @description
   * Background the pane sits on, which its sticky action bar repeats so the scrolled body passes under
   * one band: the page surface beside the list, the raised surface inside the reading sheet.
   *
   * @type {InputSignal<'page' | 'raised'>}
   */
  public readonly surface: InputSignal<'page' | 'raised'> = input<'page' | 'raised'>('page');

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
    readonly remove: typeof lucideTrash2;
    readonly reply: typeof lucideReply;
  } = {
    archive: lucideArchive,
    remove: lucideTrash2,
    reply: lucideReply,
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
  // #endregion

  // #region Methods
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

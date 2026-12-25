import { ChangeDetectionStrategy, Component, input, type InputSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideChevronRight } from '@ng-icons/lucide';
import { ITEM_IMPORTS } from '@vfortin/ui';

/**
 * Component MailRowComponent
 * @class MailRowComponent
 *
 * @description
 * One mail of the « Mails » page, a `uiItem` link: the whole row opens it. Its content is the badge of its state, beside
 * the name or under a long one.
 */
@Component({
  selector: 'contact-mail-row',
  imports: [ITEM_IMPORTS, NgIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  templateUrl: './mail-row.component.html',
})
export class MailRowComponent {
  // #region Properties
  /**
   * Property name
   * @readonly
   *
   * @description
   * Name of the mail.
   *
   * @type {InputSignal<string>}
   */
  public readonly name: InputSignal<string> = input.required<string>();

  /**
   * Property summary
   * @readonly
   *
   * @description
   * What the mail is for, or how it starts.
   *
   * @type {InputSignal<string>}
   */
  public readonly summary: InputSignal<string> = input.required<string>();

  /**
   * Property link
   * @readonly
   *
   * @description
   * Address of its page, from the route of the list.
   *
   * @type {InputSignal<readonly string[]>}
   */
  public readonly link: InputSignal<readonly string[]> = input.required<readonly string[]>();

  /**
   * Property icon
   * @readonly
   *
   * @description
   * Icon of its key; none in a list of mails of the same kind, nor on a phone.
   *
   * @type {InputSignal<string | null>}
   */
  public readonly icon: InputSignal<string | null> = input<string | null>(null);

  /**
   * Property chevron
   * @readonly
   *
   * @description
   * Lucide icon of a row that opens a page.
   *
   * @type {typeof lucideChevronRight}
   */
  protected readonly chevron: typeof lucideChevronRight = lucideChevronRight;
  // #endregion
}

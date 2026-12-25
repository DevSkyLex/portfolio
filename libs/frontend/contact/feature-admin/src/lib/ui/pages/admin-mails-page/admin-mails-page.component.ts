import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  computed,
  inject,
  type Signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowUpRight, lucideBell, lucideMailCheck } from '@ng-icons/lucide';
import {
  type AdminMailTemplate,
  AdminMailStore,
  type AdminMailStoreType,
} from '@vfortin/contact-web-data-access';
import {
  BadgeDirective,
  ButtonDirective,
  FormAlertsComponent,
  PAGE_HEADER_IMPORTS,
  SETTINGS_SECTION,
  TileDirective,
  restoreFocus,
} from '@vfortin/ui';
import {
  MAIL_GUIDE_URL,
  MAIL_TRANSPORT_NAMES,
} from '@internal/contact-web-feature-admin/lib/constants/mail-delivery.constants';
import { AUTOMATIC_MAIL_NAMES } from '@internal/contact-web-feature-admin/lib/constants/mail-kinds.constants';
import { MAIL_ROWS } from '@internal/contact-web-feature-admin/lib/constants/mail-row.constants';
import { MailRowComponent } from '@internal/contact-web-feature-admin/lib/ui/components/mail-row/mail-row.component';
import { mailSummary } from '@internal/contact-web-feature-admin/lib/utils/mail-variables/mail-variables.utils';

/**
 * Component AdminMailsPageComponent
 * @class AdminMailsPageComponent
 *
 * @description
 * « Mails » (D63): how they leave, which is set on the server and only shown here, then the texts that the owner
 * can change, each one a row that opens its page: the two automatic mails, and the templates that start a reply.
 */
@Component({
  selector: 'contact-admin-mails-page',
  imports: [
    BadgeDirective,
    ButtonDirective,
    FormAlertsComponent,
    MailRowComponent,
    NgIcon,
    PAGE_HEADER_IMPORTS,
    RouterLink,
    TileDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AdminMailStore],
  host: { class: 'flex min-h-dvh flex-col' },
  templateUrl: './admin-mails-page.component.html',
})
export class AdminMailsPageComponent {
  // #region Properties
  /**
   * Property store
   * @readonly
   *
   * @description
   * Settings and templates of the page.
   *
   * @type {AdminMailStoreType}
   */
  protected readonly store: AdminMailStoreType = inject<AdminMailStoreType>(AdminMailStore);

  /**
   * Property notification
   * @readonly
   *
   * @description
   * Mail sent to the owner for each message.
   *
   * @type {Signal<AdminMailTemplate | undefined>}
   */
  protected readonly notification: Signal<AdminMailTemplate | undefined> = computed<
    AdminMailTemplate | undefined
  >((): AdminMailTemplate | undefined =>
    this.store.templates().find((template): boolean => template.kind === 'notification'),
  );

  /**
   * Property acknowledgement
   * @readonly
   *
   * @description
   * Mail sent to the visitor once their message has arrived.
   *
   * @type {Signal<AdminMailTemplate | undefined>}
   */
  protected readonly acknowledgement: Signal<AdminMailTemplate | undefined> = computed<
    AdminMailTemplate | undefined
  >((): AdminMailTemplate | undefined =>
    this.store.templates().find((template): boolean => template.kind === 'acknowledgement'),
  );

  /**
   * Property replies
   * @readonly
   *
   * @description
   * Every reply template, those that are no longer offered included.
   *
   * @type {Signal<readonly AdminMailTemplate[]>}
   */
  protected readonly replies: Signal<readonly AdminMailTemplate[]> = computed<
    readonly AdminMailTemplate[]
  >((): readonly AdminMailTemplate[] =>
    this.store.templates().filter((template): boolean => template.kind === 'reply'),
  );

  /**
   * Property names
   * @readonly
   *
   * @description
   * Names of the automatic mails.
   *
   * @type {typeof AUTOMATIC_MAIL_NAMES}
   */
  protected readonly names: typeof AUTOMATIC_MAIL_NAMES = AUTOMATIC_MAIL_NAMES;

  /**
   * Property transports
   * @readonly
   *
   * @description
   * Name of each way out.
   *
   * @type {typeof MAIL_TRANSPORT_NAMES}
   */
  protected readonly transports: typeof MAIL_TRANSPORT_NAMES = MAIL_TRANSPORT_NAMES;

  /**
   * Property guide
   * @readonly
   *
   * @description
   * Section of the deployment guide about the mails.
   *
   * @type {string}
   */
  protected readonly guide: string = MAIL_GUIDE_URL;

  /**
   * Property settings
   * @readonly
   *
   * @description
   * Classes of a settings tile.
   *
   * @type {typeof SETTINGS_SECTION}
   */
  protected readonly settings: typeof SETTINGS_SECTION = SETTINGS_SECTION;

  /**
   * Property rows
   * @readonly
   *
   * @description
   * Classes of a list of mails.
   *
   * @type {typeof MAIL_ROWS}
   */
  protected readonly rows: typeof MAIL_ROWS = MAIL_ROWS;

  /**
   * Property summary
   * @readonly
   *
   * @description
   * Subject and first words of a reply template.
   *
   * @type {typeof mailSummary}
   */
  protected readonly summary: typeof mailSummary = mailSummary;

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icons of the page.
   */
  protected readonly icons: {
    readonly acknowledgement: typeof lucideMailCheck;
    readonly guide: typeof lucideArrowUpRight;
    readonly notification: typeof lucideBell;
  } = {
    acknowledgement: lucideMailCheck,
    guide: lucideArrowUpRight,
    notification: lucideBell,
  } as const;

  /**
   * Property host
   * @readonly
   *
   * @description
   * Host element, searched for the place of the focus once « Réessayer » is gone.
   *
   * @type {HTMLElement}
   */
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Injector of the hook that gives the focus back.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Reads the settings and the templates.
   */
  public constructor() {
    void this.store.load();
  }
  // #endregion

  // #region Methods
  /**
   * Method reload
   * @method reload
   *
   * @description
   * Reads again after a failure. The button pressed leaves with its alert: the focus goes to that of the next
   * failure, else to what was read.
   *
   * @returns {Promise<void>} Completion of the reading.
   */
  protected async reload(): Promise<void> {
    await this.store.load();
    restoreFocus(this.host, 'ui-form-alerts button, section a', this.injector);
  }
  // #endregion
}

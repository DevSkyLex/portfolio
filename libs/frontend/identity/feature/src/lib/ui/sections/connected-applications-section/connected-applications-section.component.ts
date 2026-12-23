import { DOCUMENT, DatePipe } from '@angular/common';
import {
  type Signal,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  viewChild,
  viewChildren,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideBlocks, lucideCircleAlert } from '@ng-icons/lucide';
import {
  type ConnectedApplication,
  ConnectedApplicationsStore,
  type ConnectedApplicationsStoreType,
  type McpScopeName,
} from '@vfortin/identity-web-data-access';
import {
  AlertDirective,
  BadgeDirective,
  ButtonDirective,
  ConfirmDialogService,
  SkeletonDirective,
  ToastService,
} from '@vfortin/ui';
import { OAUTH_SCOPE_TEXTS } from '@internal/identity-web-feature/lib/constants/oauth-scopes.constants';
import {
  SETTINGS_SECTION,
  SETTING_ROW,
} from '@internal/identity-web-feature/lib/constants/settings-section.constants';
import { knownClientLogo } from '@internal/identity-web-feature/lib/utils/known-client-logo/known-client-logo.utils';

/**
 * Component ConnectedApplicationsSectionComponent
 * @class ConnectedApplicationsSectionComponent
 *
 * @description
 * « Applications connectées » section of the security page (D36 settings revision, D45): the MCP
 * clients the owner authorized, one setting row each (logo or icon tile, name, an « Non vérifiée »
 * badge for a dynamic registration, host and scopes, consent and last-use dates) with « Révoquer » at
 * its end, confirmed in an alert dialog; one plain sentence when none. It is the last section of the
 * page's settings layout, on the same grid as the others, and owns its store.
 */
@Component({
  selector: 'identity-connected-applications-section',
  imports: [AlertDirective, BadgeDirective, ButtonDirective, DatePipe, NgIcon, SkeletonDirective],
  providers: [ConnectedApplicationsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Last child of the settings layout, whose hairline stands above it: the section inside is the only
  // child of this host, so it adds no space of its own around itself.
  host: { class: 'block pt-8' },
  templateUrl: './connected-applications-section.component.html',
})
export class ConnectedApplicationsSectionComponent {
  // #region Properties
  /**
   * Property store
   * @readonly
   *
   * @description
   * Section-scoped list and revocation.
   *
   * @type {ConnectedApplicationsStoreType}
   */
  protected readonly store: ConnectedApplicationsStoreType = inject<ConnectedApplicationsStoreType>(
    ConnectedApplicationsStore,
  );

  /**
   * Property confirmDialog
   * @readonly
   *
   * @description
   * Confirms a revocation.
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
   * Administration toaster.
   *
   * @type {ToastService}
   */
  private readonly toasts: ToastService = inject<ToastService>(ToastService);

  /**
   * Property document
   * @readonly
   *
   * @description
   * Document whose focused element is checked after a revocation.
   *
   * @type {Document}
   */
  private readonly document: Document = inject<Document>(DOCUMENT);

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Injector of the render hook that restores the focus after a revocation.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);

  /**
   * Property title
   * @readonly
   *
   * @description
   * Section heading, focused once no application is left.
   *
   * @type {Signal<ElementRef<HTMLElement>>}
   */
  private readonly title: Signal<ElementRef<HTMLElement>> =
    viewChild.required<ElementRef<HTMLElement>>('title');

  /**
   * Property revokeButtons
   * @readonly
   *
   * @description
   * « Révoquer » buttons in list order.
   */
  private readonly revokeButtons: Signal<readonly ElementRef<HTMLButtonElement>[]> = viewChildren(
    'revokeButton',
    { read: ElementRef },
  );

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icons of the section.
   */
  protected readonly icons: {
    readonly app: typeof lucideBlocks;
    readonly error: typeof lucideCircleAlert;
  } = { app: lucideBlocks, error: lucideCircleAlert } as const;

  /**
   * Property settings
   * @readonly
   *
   * @description
   * Classes of the settings sections.
   *
   * @type {typeof SETTINGS_SECTION}
   */
  protected readonly settings: typeof SETTINGS_SECTION = SETTINGS_SECTION;

  /**
   * Property setting
   * @readonly
   *
   * @description
   * Classes of the setting rows.
   *
   * @type {typeof SETTING_ROW}
   */
  protected readonly setting: typeof SETTING_ROW = SETTING_ROW;
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Reads the list.
   */
  public constructor() {
    void this.store.load();
  }
  // #endregion

  // #region Methods
  /**
   * Method brandLogo
   * @method brandLogo
   *
   * @description
   * Brand logo of a known client that publishes none (Claude), shown when no logo was fetched.
   *
   * @param {ConnectedApplication} application - Listed client.
   * @returns {string | null} SVG markup, or `null`.
   */
  protected brandLogo(application: ConnectedApplication): string | null {
    return knownClientLogo(application.clientId, application.registration);
  }

  /**
   * Method nameOf
   * @method nameOf
   *
   * @description
   * Display name of an application, its host without one.
   *
   * @param {ConnectedApplication} application - Listed application.
   *
   * @returns {string} Name.
   */
  protected nameOf(application: ConnectedApplication): string {
    return application.name ?? application.host;
  }

  /**
   * Method scopesOf
   * @method scopesOf
   *
   * @description
   * Granted scopes in plain words.
   *
   * @param {ConnectedApplication} application - Listed application.
   *
   * @returns {string} Comma-separated labels.
   */
  protected scopesOf(application: ConnectedApplication): string {
    return application.scopes
      .map((scope: McpScopeName): string => OAUTH_SCOPE_TEXTS[scope].title)
      .join(', ');
  }

  /**
   * Method revokeLabelOf
   * @method revokeLabelOf
   *
   * @description
   * Accessible name of the revoke button of an application.
   *
   * @param {ConnectedApplication} application - Listed application.
   *
   * @returns {string} Label naming the application.
   */
  protected revokeLabelOf(application: ConnectedApplication): string {
    const name: string = this.nameOf(application);
    return $localize`:@@admin.apps.revokeLabel:Révoquer ${name}:name:`;
  }

  /**
   * Method revoke
   * @method revoke
   *
   * @description
   * Confirms, then revokes an application, reports the outcome in a toast and keeps the keyboard in
   * the section.
   *
   * @param {ConnectedApplication} application - Application to revoke.
   *
   * @returns {Promise<void>} Resolves once reported, or at once on cancel.
   */
  protected async revoke(application: ConnectedApplication): Promise<void> {
    const name: string = this.nameOf(application);
    const confirmed: boolean = await this.confirmDialog.confirm({
      title: $localize`:@@admin.apps.confirm.title:Révoquer l’accès de ${name}:name: ?`,
      description: $localize`:@@admin.apps.confirm.description:L’application ne pourra plus renouveler ses accès ni agir sur le contenu du site ; elle devra demander une nouvelle autorisation. Un jeton déjà délivré expire au plus tard dans cinq minutes.`,
      confirmLabel: $localize`:@@admin.apps.confirm.revoke:Révoquer`,
      tone: 'danger',
    });
    if (!confirmed) return;
    const place: number = this.store.applications()?.indexOf(application) ?? 0;
    const revoked: boolean = await this.store.revoke(application.id);
    this.keepFocus(place);
    if (revoked) {
      this.toasts.success($localize`:@@admin.apps.toast.revoked:Accès révoqué.`);
      return;
    }
    const message: string | undefined = this.store.revokeCallState().error?.message;
    if (message !== undefined) this.toasts.error(message);
  }

  /**
   * Method keepFocus
   * @method keepFocus
   *
   * @description
   * Gives back the focus lost with the revoked row, or with its button disabled during the request: to
   * the « Révoquer » button now at its place, the last one at the end of the list, else to the section
   * heading. A focus that the user moved elsewhere meanwhile stays there.
   *
   * @param {number} place - Position of the application in the list before the request.
   */
  private keepFocus(place: number): void {
    afterNextRender(
      {
        read: (): void => {
          const { activeElement, body }: Document = this.document;
          if (activeElement && activeElement !== body) return;
          const buttons: readonly ElementRef<HTMLButtonElement>[] = this.revokeButtons();
          const target: ElementRef<HTMLElement> =
            buttons[Math.min(Math.max(place, 0), buttons.length - 1)] ?? this.title();
          target.nativeElement.focus();
        },
      },
      { injector: this.injector },
    );
  }
  // #endregion
}

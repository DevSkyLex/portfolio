import {
  ChangeDetectionStrategy,
  Component,
  LOCALE_ID,
  inject,
  input,
  output,
  type InputSignal,
  type OutputEmitterRef,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideExternalLink, lucideSearch } from '@ng-icons/lucide';
import {
  KbdDirective,
  ModifierKeyService,
  SidebarContentDirective,
  SidebarFooterDirective,
  SidebarGroupDirective,
  SidebarGroupLabelDirective,
  SidebarHeaderDirective,
  SidebarMenuBadgeDirective,
  SidebarMenuButtonDirective,
  SidebarMenuDirective,
  SidebarMenuItemDirective,
  TooltipDirective,
} from '@vfortin/ui';
import { AdminWorkspaceMenuComponent } from '@internal/web-shell/lib/admin/layouts/admin-layout/components/admin-workspace-menu/admin-workspace-menu.component';
import { ADMIN_MESSAGES_PATH } from '@internal/web-shell/lib/admin/layouts/admin-layout/constants/admin-links.constants';
import type { AdminLinkGroup } from '@internal/web-shell/lib/admin/layouts/admin-layout/models/admin-link/admin-link-group.interface';

/**
 * Component AdminSidebarComponent
 * @class AdminSidebarComponent
 *
 * @description
 * Content of the sidebar, made of the sidebar parts of the catalogue: the workspace menu, the search, the
 * sections by group with the count of unread messages, and the link to the site. The layout shows it in its resizable panel, or in a
 * side sheet on a narrow window (D36). Under a `group/sidebar` whose `data-collapsible` is `icon`, only the icons
 * show: the labels stay as accessible names and as tooltips.
 */
@Component({
  selector: 'app-admin-sidebar',
  imports: [
    AdminWorkspaceMenuComponent,
    KbdDirective,
    NgIcon,
    RouterLink,
    RouterLinkActive,
    SidebarContentDirective,
    SidebarFooterDirective,
    SidebarGroupDirective,
    SidebarGroupLabelDirective,
    SidebarHeaderDirective,
    SidebarMenuBadgeDirective,
    SidebarMenuButtonDirective,
    SidebarMenuDirective,
    SidebarMenuItemDirective,
    TooltipDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex h-full min-h-0 flex-col' },
  templateUrl: './admin-sidebar.component.html',
})
export class AdminSidebarComponent {
  // #region Properties
  /**
   * Property groups
   * @readonly
   *
   * @description
   * Sections of the administration, by group.
   *
   * @type {InputSignal<readonly AdminLinkGroup[]>}
   */
  public readonly groups: InputSignal<readonly AdminLinkGroup[]> =
    input.required<readonly AdminLinkGroup[]>();

  /**
   * Property rail
   * @readonly
   *
   * @description
   * Whether the sidebar shows icons only: the labels move to tooltips.
   *
   * @type {InputSignal<boolean>}
   */
  public readonly rail: InputSignal<boolean> = input<boolean>(false);

  /**
   * Property unread
   * @readonly
   *
   * @description
   * Unread messages, shown at the end of their entry; nothing at zero.
   *
   * @type {InputSignal<number>}
   */
  public readonly unread: InputSignal<number> = input<number>(0);

  /**
   * Property siteHref
   * @readonly
   *
   * @description
   * Address of the public site in the language of this build.
   *
   * @type {InputSignal<string>}
   */
  public readonly siteHref: InputSignal<string> = input.required<string>();

  /**
   * Property searchRequested
   * @readonly
   *
   * @description
   * Asks for the command palette.
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly searchRequested: OutputEmitterRef<void> = output<void>();

  /**
   * Property shortcutsRequested
   * @readonly
   *
   * @description
   * Asks for the keyboard shortcuts help.
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly shortcutsRequested: OutputEmitterRef<void> = output<void>();

  /**
   * Property logoutRequested
   * @readonly
   *
   * @description
   * Asks to end the session.
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly logoutRequested: OutputEmitterRef<void> = output<void>();

  /**
   * Property messagesPath
   * @readonly
   *
   * @description
   * Path of the entry that carries the count of unread messages.
   *
   * @type {typeof ADMIN_MESSAGES_PATH}
   */
  protected readonly messagesPath: typeof ADMIN_MESSAGES_PATH = ADMIN_MESSAGES_PATH;

  /**
   * Property modifier
   * @readonly
   *
   * @description
   * Key caps of the search shortcut on this platform.
   *
   * @type {ModifierKeyService}
   */
  protected readonly modifier: ModifierKeyService = inject<ModifierKeyService>(ModifierKeyService);

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide glyphs of the search and of the link to the site.
   *
   * @type {{ readonly search: typeof lucideSearch; readonly site: typeof lucideExternalLink }}
   */
  protected readonly icons: {
    readonly search: typeof lucideSearch;
    readonly site: typeof lucideExternalLink;
  } = { search: lucideSearch, site: lucideExternalLink } as const;

  /**
   * Property plurals
   * @readonly
   *
   * @description
   * Plural rules of the interface language.
   *
   * @type {Intl.PluralRules}
   */
  private readonly plurals: Intl.PluralRules = new Intl.PluralRules(inject<string>(LOCALE_ID));
  // #endregion

  // #region Methods
  /**
   * Method unreadLabel
   *
   * @description
   * Words read after the count of unread messages.
   *
   * @param {number} count - Unread messages.
   *
   * @returns {string} « non lu » or « non lus ».
   */
  protected unreadLabel(count: number): string {
    return this.plurals.select(count) === 'one'
      ? $localize`:@@admin.shell.unread.one:non lu`
      : $localize`:@@admin.shell.unread.other:non lus`;
  }
  // #endregion
}

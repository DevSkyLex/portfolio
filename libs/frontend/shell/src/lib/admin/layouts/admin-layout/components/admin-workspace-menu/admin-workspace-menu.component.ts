import { DOCUMENT } from '@angular/common';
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
import { Router } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideChevronsUpDown,
  lucideKeyboard,
  lucideLogOut,
  lucideMonitor,
  lucideMoon,
  lucideSun,
} from '@ng-icons/lucide';
import { DropdownMenuImports, SidebarMenuButtonDirective, TooltipDirective } from '@vfortin/ui';
import { localeUrl } from '@internal/web-shell/lib/admin/layouts/admin-layout/utils/locale-url/locale-url.utils';
import { SiteLogoComponent } from '@internal/web-shell/lib/layout/site-layout/components/site-logo/site-logo.component';
import type { Language } from '@internal/web-shell/lib/layout/site-layout/models/language/language.type';
import type { ThemeMode } from '@internal/web-shell/lib/theme/models/theme-mode/theme-mode.type';
import { ThemeService } from '@internal/web-shell/lib/theme/theme.service';

/**
 * Component AdminWorkspaceMenuComponent
 * @class AdminWorkspaceMenuComponent
 *
 * @description
 * Head of the sidebar: the mark and the name of the site open one menu that holds the theme, the
 * language, the keyboard shortcuts and the logout (D36).
 */
@Component({
  selector: 'app-admin-workspace-menu',
  imports: [
    DropdownMenuImports,
    NgIcon,
    SidebarMenuButtonDirective,
    SiteLogoComponent,
    TooltipDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  templateUrl: './admin-workspace-menu.component.html',
})
export class AdminWorkspaceMenuComponent {
  // #region Properties
  /**
   * Property rail
   * @readonly
   *
   * @description
   * Whether the sidebar shows icons only: the name moves to a tooltip.
   *
   * @type {InputSignal<boolean>}
   */
  public readonly rail: InputSignal<boolean> = input<boolean>(false);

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
   * Property document
   * @readonly
   *
   * @description
   * Document whose location the other language is loaded from.
   *
   * @type {Document}
   */
  private readonly document: Document = inject<Document>(DOCUMENT);

  /**
   * Property router
   * @readonly
   *
   * @description
   * Current admin address, kept by a language switch.
   *
   * @type {Router}
   */
  private readonly router: Router = inject<Router>(Router);

  /**
   * Property theme
   * @readonly
   *
   * @description
   * Theme preference shared with the public pages.
   *
   * @type {ThemeService}
   */
  protected readonly theme: ThemeService = inject<ThemeService>(ThemeService);

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Language of this build.
   *
   * @type {Language}
   */
  protected readonly locale: Language = inject<string>(LOCALE_ID).startsWith('en') ? 'en' : 'fr';

  /**
   * Property languages
   * @readonly
   *
   * @description
   * Languages of the site, each in its own name.
   *
   * @type {readonly { readonly value: Language; readonly label: string }[]}
   */
  protected readonly languages: readonly { readonly value: Language; readonly label: string }[] = [
    { value: 'fr', label: 'Français' },
    { value: 'en', label: 'English' },
  ];

  /**
   * Property themes
   * @readonly
   *
   * @description
   * Theme choices with their icon.
   *
   * @type {readonly { readonly value: ThemeMode; readonly label: string; readonly icon: string }[]}
   */
  protected readonly themes: readonly {
    readonly value: ThemeMode;
    readonly label: string;
    readonly icon: string;
  }[] = [
    { value: 'system', label: $localize`:@@layout.themeSystem:Système`, icon: lucideMonitor },
    { value: 'dark', label: $localize`:@@layout.themeDark:Sombre`, icon: lucideMoon },
    { value: 'light', label: $localize`:@@layout.themeLight:Clair`, icon: lucideSun },
  ];

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide glyphs of the trigger and of the actions.
   *
   * @type {{ readonly expand: typeof lucideChevronsUpDown; readonly logout: typeof lucideLogOut; readonly shortcuts: typeof lucideKeyboard }}
   */
  protected readonly icons: {
    readonly expand: typeof lucideChevronsUpDown;
    readonly logout: typeof lucideLogOut;
    readonly shortcuts: typeof lucideKeyboard;
  } = {
    expand: lucideChevronsUpDown,
    logout: lucideLogOut,
    shortcuts: lucideKeyboard,
  } as const;
  // #endregion

  // #region Methods
  /**
   * Method setTheme
   *
   * @description
   * Applies the chosen theme, revealed from the trigger of the menu.
   *
   * @param {unknown} mode - Value of the chosen item.
   * @param {Element} origin - Element the theme spreads from.
   */
  protected setTheme(mode: unknown, origin: Element): void {
    if (mode === 'system' || mode === 'dark' || mode === 'light') this.theme.set(mode, origin);
  }

  /**
   * Method switchLanguage
   *
   * @description
   * Loads the current admin address from the build of another language.
   *
   * @param {unknown} language - Value of the chosen item.
   */
  protected switchLanguage(language: unknown): void {
    if ((language !== 'fr' && language !== 'en') || language === this.locale) return;
    this.document.location.assign(localeUrl(this.router.url, language));
  }
  // #endregion
}

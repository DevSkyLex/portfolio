import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideCompass } from '@ng-icons/lucide';
import { ButtonDirective, EMPTY_IMPORTS, PAGE_HEADER_IMPORTS } from '@vfortin/ui';

/**
 * Component AdminNotFoundPageComponent
 * @class AdminNotFoundPageComponent
 *
 * @description
 * What the owner reads at an address that the administration does not have: without it the router looks
 * for the address among the pages of the site, outside the layout of the owner. The menu stays beside it.
 */
@Component({
  selector: 'app-admin-not-found-page',
  imports: [NgIcon, ButtonDirective, EMPTY_IMPORTS, PAGE_HEADER_IMPORTS, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-dvh flex-col' },
  template: `
    <ui-page-header>
      <h1 uiPageHeaderTitle i18n="@@admin.notFound.title">Page introuvable</h1>
    </ui-page-header>
    <div uiEmpty layout="fill">
      <div uiEmptyHeader>
        <div uiEmptyMedia variant="icon"><ng-icon [svg]="icon" size="20" aria-hidden="true" /></div>
        <p uiEmptyDescription i18n="@@admin.notFound.description">
          L’administration n’a pas de page à cette adresse.
        </p>
      </div>
      <div uiEmptyContent>
        <a
          uiBtn
          data-main-action
          variant="secondary"
          size="sm"
          class="pointer-coarse:h-10"
          routerLink="/admin/dashboard"
          i18n="@@admin.notFound.back"
          >Tableau de bord</a
        >
      </div>
    </div>
  `,
})
export class AdminNotFoundPageComponent {
  // #region Properties
  /**
   * Property icon
   * @readonly
   *
   * @description
   * Lucide icon of the key above the title.
   */
  protected readonly icon: typeof lucideCompass = lucideCompass;
  // #endregion
}

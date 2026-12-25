import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { lucideCompass } from '@ng-icons/lucide';
import { ButtonDirective, EMPTY_IMPORTS, KeyComponent } from '@vfortin/ui';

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
  imports: [ButtonDirective, EMPTY_IMPORTS, KeyComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-dvh flex-col' },
  template: `
    <div uiEmpty layout="fill">
      <div uiEmptyHeader>
        <div uiEmptyMedia><ui-key size="lg" [icon]="icon" /></div>
        <h1 uiEmptyTitle i18n="@@admin.notFound.title">Page introuvable</h1>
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

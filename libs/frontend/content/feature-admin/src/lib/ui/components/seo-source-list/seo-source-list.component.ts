import { ChangeDetectionStrategy, Component, input, type InputSignal } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { ITEM_IMPORTS } from '@vfortin/ui';
import type { SeoSourceStatus } from '@internal/content-web-feature-admin/lib/models/seo-source-status/seo-source-status.interface';

/**
 * Component SeoSourceListComponent
 * @class SeoSourceListComponent
 *
 * @description
 * Sources of the dashboard, at the end of the overview (D51): for each, the icon of its state, its name
 * and the sentence saying when it was last collected or why it was not. The sentence carries the
 * state, so the icon stays decorative. The rows have no frame: they sit in the card of the overview.
 */
@Component({
  selector: 'content-seo-source-list',
  imports: [ITEM_IMPORTS, NgIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ul uiItemGroup class="grid gap-x-6 gap-y-4 @min-[36rem]/dashboard:grid-cols-2">
      @for (source of sources(); track source.id) {
        <li uiItem size="sm" class="min-w-0 flex-nowrap items-start gap-3 p-0">
          <span uiItemMedia [class]="'mt-0.5 ' + source.status.classes">
            <ng-icon [svg]="source.status.icon" size="16" aria-hidden="true" />
          </span>
          <div uiItemContent class="min-w-0 gap-0.5">
            <span uiItemTitle class="font-medium">{{ source.name }}</span>
            <span uiItemDescription class="line-clamp-none">{{ source.detail }}</span>
          </div>
        </li>
      }
    </ul>
  `,
})
export class SeoSourceListComponent {
  // #region Properties
  /**
   * Property sources
   * @readonly
   *
   * @description
   * States of the dashboard's sources, in tab order.
   *
   * @type {InputSignal<readonly SeoSourceStatus[]>}
   */
  public readonly sources: InputSignal<readonly SeoSourceStatus[]> =
    input.required<readonly SeoSourceStatus[]>();
  // #endregion
}

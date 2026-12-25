import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
  type InputSignal,
  type InputSignalWithTransform,
  type Signal,
} from '@angular/core';
import { CARD_IMPORTS } from '@vfortin/ui';
import type { SeoFigure } from '@internal/content-web-feature-admin/lib/models/seo-figure/seo-figure.interface';
import { SeoKpiTileComponent } from '@internal/content-web-feature-admin/lib/ui/components/seo-kpi-tile/seo-kpi-tile.component';

/**
 * Constant GRID_CLASSES
 *
 * @description
 * Columns by the number of figures, each wide enough for the longest name and its change on one line.
 *
 * @type {Readonly<Record<number, string>>}
 */
const GRID_CLASSES: Readonly<Record<number, string>> = {
  4: 'grid grid-cols-2 gap-4 @min-[60rem]/dashboard:grid-cols-4',
  5: 'grid grid-cols-2 gap-4 [&>:last-child]:col-span-2 @min-[48rem]/dashboard:[&>:last-child]:col-span-1 @min-[48rem]/dashboard:grid-cols-3 @min-[66rem]/dashboard:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.4fr)]',
  6: 'grid grid-cols-2 gap-4 @min-[40rem]/dashboard:grid-cols-3 @min-[64rem]/dashboard:grid-cols-6',
};

/**
 * Component SeoFigureListComponent
 * @class SeoFigureListComponent
 *
 * @description
 * Key figures opening a tab of the « Tableau de bord » (D51): a row of small cards, one per figure, on one grid.
 * The period they are compared with is written once, in the header of the section.
 */
@Component({
  selector: 'content-seo-figure-list',
  imports: [CARD_IMPORTS, SeoKpiTileComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ul [class]="gridClasses()">
      @for (figure of figures(); track figure.id) {
        <li uiCard variant="outline" size="sm">
          <div uiCardContent>
            <content-seo-kpi-tile [figure]="figure" [stale]="stale()" />
          </div>
        </li>
      }
    </ul>
  `,
})
export class SeoFigureListComponent {
  // #region Properties
  /**
   * Property figures
   * @readonly
   *
   * @description
   * Key figures of the tab, in display order.
   *
   * @type {InputSignal<readonly SeoFigure[]>}
   */
  public readonly figures: InputSignal<readonly SeoFigure[]> =
    input.required<readonly SeoFigure[]>();

  /**
   * Property stale
   * @readonly
   *
   * @description
   * Whether another window is loading.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly stale: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property gridClasses
   * @readonly
   *
   * @description
   * Columns for the number of figures.
   *
   * @type {Signal<string>}
   */
  protected readonly gridClasses: Signal<string> = computed<string>(
    (): string => GRID_CLASSES[this.figures().length] ?? 'grid grid-cols-2 gap-4',
  );
  // #endregion
}

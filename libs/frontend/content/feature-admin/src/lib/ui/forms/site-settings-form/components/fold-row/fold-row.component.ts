import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
  model,
  type InputSignal,
  type InputSignalWithTransform,
  type ModelSignal,
  type Signal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideChevronDown, lucideCircleAlert } from '@ng-icons/lucide';
import {
  CollapsibleContentComponent,
  CollapsibleDirective,
  CollapsibleTriggerDirective,
} from '@vfortin/ui';

/**
 * Component FoldRowComponent
 * @class FoldRowComponent
 *
 * @description
 * Row of a list of settings, folded at rest (56 px): the name of what it holds, one line of summary and a
 * chevron, then its fields under it, level with the name. The whole row opens it. `[foldRowHandle]` takes the
 * grip of a sortable row, `[foldRowAside]` its switch. Closed over an error, the row says so in the place of
 * its summary.
 */
@Component({
  selector: 'content-fold-row',
  imports: [CollapsibleContentComponent, CollapsibleDirective, CollapsibleTriggerDirective, NgIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Its own container: the copy of a dragged row leaves the list.
  host: { class: '@container/fold block min-w-0', 'data-slot': 'fold-row' },
  templateUrl: './fold-row.component.html',
})
export class FoldRowComponent {
  // #region Properties
  /**
   * Property rowId
   * @readonly
   *
   * @description
   * Stem of the ids of the row: its button is `<rowId>-toggle`, its name `<rowId>-name`.
   *
   * @type {InputSignal<string>}
   */
  public readonly rowId: InputSignal<string> = input.required<string>();

  /**
   * Property name
   * @readonly
   *
   * @description
   * What the row holds.
   *
   * @type {InputSignal<string>}
   */
  public readonly name: InputSignal<string> = input.required<string>();

  /**
   * Property summary
   * @readonly
   *
   * @description
   * One line under the name, none when it has nothing to add.
   *
   * @type {InputSignal<string | null>}
   */
  public readonly summary: InputSignal<string | null> = input<string | null>(null);

  /**
   * Property open
   * @readonly
   *
   * @description
   * Whether the fields show.
   *
   * @type {ModelSignal<boolean>}
   */
  public readonly open: ModelSignal<boolean> = model<boolean>(false);

  /**
   * Property indented
   * @readonly
   *
   * @description
   * Whether the list has a column of grips, that this row fills or leaves empty.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly indented: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property muted
   * @readonly
   *
   * @description
   * Whether what the row holds is hidden on the site.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly muted: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property failed
   * @readonly
   *
   * @description
   * Whether a field of the row shows an error.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly failed: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property still
   * @readonly
   *
   * @description
   * Unfolds the row at once: a refused save opens it to give the focus to a field, which must already be
   * in its place to take it.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly still: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property toFix
   * @readonly
   *
   * @description
   * Whether the closed row hides an error; open, its fields show it.
   *
   * @type {Signal<boolean>}
   */
  protected readonly toFix: Signal<boolean> = computed<boolean>(
    (): boolean => this.failed() && !this.open(),
  );

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icons of the row.
   */
  protected readonly icons: {
    readonly alert: typeof lucideCircleAlert;
    readonly unfold: typeof lucideChevronDown;
  } = { alert: lucideCircleAlert, unfold: lucideChevronDown } as const;
  // #endregion
}

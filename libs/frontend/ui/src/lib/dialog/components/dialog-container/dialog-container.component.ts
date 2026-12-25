import { CdkDialogContainer, DialogRef, type DialogContainer } from '@angular/cdk/dialog';
import { CdkPortalOutlet } from '@angular/cdk/portal';
import {
  ChangeDetectionStrategy,
  Component,
  type DestroyRef,
  type OnDestroy,
  computed,
  inject,
  signal,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideX } from '@ng-icons/lucide';
import { buttonVariants } from '@internal/ui/lib/button/constants/button.variants';
import { cn } from '@internal/ui/lib/class-names/class-names.utils';
import type { DialogPanel } from '@internal/ui/lib/dialog/models/dialog/dialog-panel.interface';
import { DIALOG_PANEL } from '@internal/ui/lib/dialog/tokens/dialog-panel/dialog-panel.token';

/**
 * Class DialogContainerComponent
 * @class DialogContainerComponent
 *
 * @description
 * Styles the CDK modal container, provides its close control and tracks title and description
 * relationships for assistive technology. Closing gives the focus back without moving the page, which CDK would scroll
 * to the element: Safari leaves the focus on the section around a pressed button, sometimes far above it.
 */
@Component({
  selector: 'ui-dialog-container',
  imports: [CdkPortalOutlet, NgIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template cdkPortalOutlet />
    @if (panel.closeLabel; as label) {
      <button
        type="button"
        data-slot="dialog-close"
        [class]="closeClasses"
        [attr.aria-label]="label"
        (click)="dismiss()"
      >
        <ng-icon [svg]="icons.x" size="16" aria-hidden="true" />
      </button>
    }
  `,
  host: {
    '[class]': 'panel.class',
    '[attr.data-slot]': 'panel.slot',
    '[attr.aria-labelledby]': 'labelledBy()',
    '[attr.aria-describedby]': 'describedBy()',
  },
})
export class DialogContainerComponent extends CdkDialogContainer implements OnDestroy {
  // #region Properties
  /**
   * Property panel
   * @readonly
   *
   * @description
   * Panel styling and accessible close-label settings supplied by the opening service.
   *
   * @type {DialogPanel}
   */
  protected readonly panel: DialogPanel = inject<DialogPanel>(DIALOG_PANEL);

  /**
   * Property previous
   * @readonly
   *
   * @description
   * Element that has the focus when the panel opens.
   *
   * @type {Element | null}
   */
  private readonly previous: Element | null = this._document.activeElement;

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Close icon definition rendered by the built-in dismiss button.
   *
   * @type {{ readonly x: typeof lucideX }}
   */
  protected readonly icons: { readonly x: typeof lucideX } = { x: lucideX } as const;

  /**
   * Property closeClasses
   * @readonly
   *
   * @description
   * Ghost button in the panel's upper-right corner, centred on the first line of the title; its icon ends
   * where the content of the panel ends. On a touch screen it grows to 40 px around the same centre.
   *
   * @type {string}
   */
  protected readonly closeClasses: string = cn(
    buttonVariants({ variant: 'ghost', size: 'sm' }),
    'absolute top-4.5 right-3.5 w-9 px-0 pointer-coarse:top-4 pointer-coarse:right-3 pointer-coarse:size-10',
  );

  /**
   * Property dialogRef
   * @readonly
   *
   * @description
   * CDK dialog reference used to dismiss the active panel.
   *
   * @type {DialogRef<unknown, unknown>}
   */
  private readonly dialogRef: DialogRef<unknown, unknown> =
    inject<DialogRef<unknown, unknown>>(DialogRef);

  /**
   * Property titles
   * @readonly
   *
   * @description
   * Registered title ids; the first one names the dialog. A signal rather than the CDK queue alone:
   * a title rendered after the panel opened (inside an `@if` of the content) registers while the
   * container is checked, and the CDK binding read from a plain array missed that change.
   *
   * @type {WritableSignal<readonly string[]>}
   */
  private readonly titles: WritableSignal<readonly string[]> = signal<readonly string[]>([]);

  /**
   * Property labelledBy
   * @readonly
   *
   * @description
   * First registered title id, or the configured CDK one; none when `ariaLabel` names the dialog.
   *
   * @type {Signal<string | null>}
   */
  protected readonly labelledBy: Signal<string | null> = computed<string | null>(() =>
    this._config.ariaLabel ? null : (this.titles()[0] ?? this._config.ariaLabelledBy ?? null),
  );

  /**
   * Property descriptions
   * @readonly
   *
   * @description
   * Registered description ids; the first registered id supplies `aria-describedby`.
   *
   * @type {WritableSignal<readonly string[]>}
   */
  private readonly descriptions: WritableSignal<readonly string[]> = signal<readonly string[]>([]);

  /**
   * Property describedBy
   * @readonly
   *
   * @description
   * First registered description id, falling back to the configured CDK description id.
   *
   * @type {Signal<string | null>}
   */
  protected readonly describedBy: Signal<string | null> = computed<string | null>(
    () => this.descriptions()[0] ?? this._config.ariaDescribedBy ?? null,
  );
  // #endregion

  // #region Lifecycle
  /**
   * Method ngOnDestroy
   * @method ngOnDestroy
   *
   * @description
   * Gives the focus back, unless something else has taken it meanwhile.
   */
  public override ngOnDestroy(): void {
    super.ngOnDestroy();
    const active: Element | null = this._document.activeElement;
    const { restoreFocus }: DialogPanel = this.panel;
    if (
      restoreFocus === false ||
      (active && active !== this._document.body && !this._elementRef.nativeElement.contains(active))
    )
      return;
    const target: Element | null =
      typeof restoreFocus === 'string'
        ? this._document.querySelector(restoreFocus)
        : restoreFocus === true
          ? this.previous
          : restoreFocus;
    if (target instanceof HTMLElement) target.focus({ preventScroll: true });
  }
  // #endregion

  // #region Methods
  /**
   * Method registerTitle
   * @method registerTitle
   *
   * @description
   * Adds a title id to the CDK dialog's labelled-by relationship and removes it with its owner.
   *
   * @param {string} id - Identifier of the title element.
   * @param {DestroyRef} destroyRef - Lifecycle scope that owns the title registration.
   * @returns {void} Completes after registering the title and its cleanup callback.
   */
  public registerTitle(id: string, destroyRef: DestroyRef): void {
    this._addAriaLabelledBy(id);
    this.titles.update((ids) => [...ids, id]);
    destroyRef.onDestroy(() => {
      this._removeAriaLabelledBy(id);
      this.titles.update((ids) => ids.filter((one) => one !== id));
    });
  }

  /**
   * Method registerDescription
   * @method registerDescription
   *
   * @description
   * Adds a description id to the dialog and removes it when its owner is destroyed.
   *
   * @param {string} id - Identifier of the description element.
   * @param {DestroyRef} destroyRef - Lifecycle scope that owns the description registration.
   * @returns {void} Completes after registering the description and its cleanup callback.
   */
  public registerDescription(id: string, destroyRef: DestroyRef): void {
    this.descriptions.update((ids) => [...ids, id]);
    destroyRef.onDestroy(() => this.descriptions.update((ids) => ids.filter((one) => one !== id)));
  }

  /**
   * Method dismiss
   * @method dismiss
   *
   * @description
   * Closes the dialog after the built-in close button is used.
   *
   * @returns {void} Completes after requesting closure of the dialog.
   */
  protected dismiss(): void {
    this.dialogRef.close(undefined, { focusOrigin: 'mouse' });
  }
  // #endregion
}

/**
 * Function injectDialogContainer
 *
 * @description
 * Returns the current dialog container when called inside one, or null outside a dialog context.
 *
 * @returns {DialogContainerComponent | null} Active dialog container, if present.
 */
export function injectDialogContainer(): DialogContainerComponent | null {
  const container: DialogContainer | undefined = inject<DialogRef<unknown, unknown>>(DialogRef, {
    optional: true,
  })?.containerInstance;
  return container instanceof DialogContainerComponent ? container : null;
}

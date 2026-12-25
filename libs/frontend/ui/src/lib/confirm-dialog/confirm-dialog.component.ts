import { DIALOG_DATA } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  AlertDialogActionDirective,
  AlertDialogCancelDirective,
  AlertDialogDescriptionDirective,
  AlertDialogFooterDirective,
  AlertDialogHeaderDirective,
  AlertDialogTitleDirective,
} from '@internal/ui/lib/alert-dialog/directives/alert-dialog-parts/alert-dialog-parts.directive';
import type { ConfirmDialogOptions } from '@internal/ui/lib/confirm-dialog/models/confirm-dialog/confirm-dialog-options.interface';
import { KbdDirective } from '@internal/ui/lib/kbd/kbd.directive';

/**
 * Component ConfirmDialogComponent
 * @class ConfirmDialogComponent
 *
 * @description
 * Content of the confirmation opened by `ConfirmDialogService`: the question in a header bar, its
 * consequence, then a footer bar with a cancelling button (focused first), which holds the Escape
 * keycap except on a touch screen, and a confirming one, red for a destructive action.
 */
@Component({
  selector: 'ui-confirm-dialog',
  imports: [
    AlertDialogActionDirective,
    AlertDialogCancelDirective,
    AlertDialogDescriptionDirective,
    AlertDialogFooterDirective,
    AlertDialogHeaderDirective,
    AlertDialogTitleDirective,
    KbdDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents', 'data-slot': 'confirm-dialog' },
  template: `
    <div uiAlertDialogHeader>
      <h2 uiAlertDialogTitle>{{ options.title }}</h2>
      @if (options.description) {
        <p uiAlertDialogDescription>{{ options.description }}</p>
      }
    </div>
    <div uiAlertDialogFooter class="gap-2">
      <button
        uiAlertDialogCancel
        variant="ghost"
        class="h-9 gap-2 ps-4 pe-2.5 text-sm/5 pointer-coarse:h-10 pointer-coarse:pe-4"
        aria-keyshortcuts="Escape"
      >
        {{ options.cancelLabel ?? cancelLabel }}
        <kbd uiKbd class="pointer-coarse:hidden" aria-hidden="true">{{ escapeKey }}</kbd>
      </button>
      <button
        uiAlertDialogAction
        class="h-9 px-4 text-sm/5 pointer-coarse:h-10"
        [variant]="options.tone === 'danger' ? 'danger' : 'primary'"
      >
        {{ options.confirmLabel }}
      </button>
    </div>
  `,
})
export class ConfirmDialogComponent {
  // #region Properties
  /**
   * Property options
   * @readonly
   *
   * @description
   * Question, consequence and labels given to `ConfirmDialogService.confirm`.
   *
   * @type {ConfirmDialogOptions}
   */
  protected readonly options: ConfirmDialogOptions = inject<ConfirmDialogOptions>(DIALOG_DATA);

  /**
   * Property cancelLabel
   * @readonly
   *
   * @description
   * Default label of the cancelling button.
   *
   * @type {string}
   */
  protected readonly cancelLabel: string = $localize`:@@ui.confirm-dialog.cancel:Annuler`;

  /**
   * Property escapeKey
   * @readonly
   *
   * @description
   * Keycap of the Escape key in the cancelling button, named as the locale's keyboards print it.
   *
   * @type {string}
   */
  protected readonly escapeKey: string = $localize`:@@ui.confirm-dialog.escape-key:Échap`;
  // #endregion
}

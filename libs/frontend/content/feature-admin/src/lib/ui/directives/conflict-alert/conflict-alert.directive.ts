import {
  DOCUMENT,
  DestroyRef,
  Directive,
  ElementRef,
  EnvironmentInjector,
  afterNextRender,
  inject,
} from '@angular/core';
import { focusError } from '@internal/content-web-feature-admin/lib/utils/focus-error/focus-error.utils';

/**
 * Directive ConflictAlertDirective
 * @class ConflictAlertDirective
 *
 * @description
 * Focus of the version conflict alert of an editor. The alert sits above the form and the write may
 * start far below it: it takes the focus as it arrives, which brings it into view and puts « Recharger »
 * one Tab away. When it leaves with that button, after the reload or at the next write, the form beside
 * it takes the focus, which therefore needs `tabindex="-1"`; a focus moved elsewhere stays there.
 */
@Directive({
  selector: '[contentConflictAlert]',
  host: { class: 'outline-none', tabindex: '-1' },
})
export class ConflictAlertDirective {
  // #region Properties
  /**
   * Property host
   * @readonly
   *
   * @description
   * Alert element.
   *
   * @type {HTMLElement}
   */
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property document
   * @readonly
   *
   * @description
   * Document whose active element is read.
   *
   * @type {Document}
   */
  private readonly document: Document = inject<Document>(DOCUMENT);

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Injector of the focus return, which outlives the alert.
   *
   * @type {EnvironmentInjector}
   */
  private readonly injector: EnvironmentInjector = inject<EnvironmentInjector>(EnvironmentInjector);

  /**
   * Property form
   *
   * @description
   * Form beside the alert, found while the alert is in the page.
   *
   * @type {HTMLFormElement | null}
   */
  private form: HTMLFormElement | null = null;
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Focuses the alert once rendered, after the write phase in which the save bar returns the focus of
   * the save, and hands the focus over when the alert goes.
   */
  public constructor() {
    afterNextRender({
      read: (): void => {
        this.form = this.host.parentElement?.querySelector<HTMLFormElement>('form') ?? null;
        focusError(this.host);
      },
    });
    inject<DestroyRef>(DestroyRef).onDestroy((): void => this.focusForm());
  }
  // #endregion

  // #region Methods
  /**
   * Method focusForm
   * @method focusForm
   *
   * @description
   * Focuses the form without scrolling when the focus went away with the alert.
   *
   * @returns {void}
   */
  private focusForm(): void {
    const form: HTMLFormElement | null = this.form;
    if (!form) return;
    afterNextRender(
      {
        read: (): void => {
          const active: Element | null = this.document.activeElement;
          if (!active || active === this.document.body) form.focus({ preventScroll: true });
        },
      },
      { injector: this.injector },
    );
  }
  // #endregion
}

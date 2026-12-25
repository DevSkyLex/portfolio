import type { CanDeactivateFn } from '@angular/router';

/**
 * Interface LeavablePage
 *
 * @description
 * Page that may hold unsaved changes and answers whether the router may leave it.
 */
export interface LeavablePage {
  // #region Methods
  /** Lets the router leave, after the confirmation of the page when it holds unsaved changes. */
  canLeave(): boolean | Promise<boolean>;
  // #endregion
}

/**
 * Guard leaveMailPage
 *
 * @description
 * Defers leaving a mail page to the page itself.
 *
 * @param {LeavablePage} page - Page being left.
 * @returns {boolean | Promise<boolean>} Whether to leave.
 */
export const leaveMailPage: CanDeactivateFn<LeavablePage> = (
  page: LeavablePage,
): boolean | Promise<boolean> => page.canLeave();

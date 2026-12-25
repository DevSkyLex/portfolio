import { DestroyRef, afterNextRender, type Injector } from '@angular/core';

/** Menu button of a row, in the admin lists. */
const ROW_ACTIONS: string = 'button[data-entry-actions]';

/**
 * Function keepRowFocus
 *
 * @description
 * Keeps the keyboard in a list whose row is about to go. It reads the place of the row now and returns
 * the step to run once the row is gone: the menu button of the row that took its place, the last one
 * at the end of the list, gets the focus, or the fallback when no row is left. A focus that the user
 * moved elsewhere meanwhile stays there. An answer may come after the list is left: nothing happens
 * then.
 *
 * @param {HTMLElement} list - Element holding the rows, in the order shown.
 * @param {HTMLElement | null} trigger - Menu button of the row to remove.
 * @param {() => HTMLElement | null | undefined} fallback - Element focused when the list is empty.
 * @param {Injector} injector - Injector of the render hook.
 *
 * @returns {() => void} Step to run after the removal.
 */
export function keepRowFocus(
  list: HTMLElement,
  trigger: HTMLElement | null,
  fallback: () => HTMLElement | null | undefined,
  injector: Injector,
): () => void {
  const buttons = (): HTMLElement[] => [...list.querySelectorAll<HTMLElement>(ROW_ACTIONS)];
  const place: number = trigger ? buttons().indexOf(trigger) : -1;
  return (): void => {
    // The hook refuses a destroyed view with an error.
    if (injector.get<DestroyRef>(DestroyRef).destroyed) return;
    afterNextRender(
      {
        read: (): void => {
          const { activeElement, body }: Document = list.ownerDocument;
          if (activeElement && activeElement !== body) return;
          const left: HTMLElement[] = buttons();
          (left[Math.min(place, left.length - 1)] ?? fallback())?.focus();
        },
      },
      { injector },
    );
  };
}

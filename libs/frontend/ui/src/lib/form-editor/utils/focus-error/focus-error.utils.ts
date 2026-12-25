import { afterNextRender, type Injector } from '@angular/core';

/**
 * Constant ERROR_SCROLL_MARGIN
 *
 * @description
 * Room kept around a field brought into view, for its label or the toolbar of the article editor above
 * it and its message below it. The scroll padding of `admin.css` already clears the page header and the
 * save bar.
 *
 * @type {string}
 */
const ERROR_SCROLL_MARGIN: string = '2rem';

/**
 * Constant ERROR_SCROLL_BARS
 *
 * @description
 * Height in pixels that a field cannot use in the window: the scroll padding of `admin.css` (7rem and
 * 5rem) and the margin above, twice.
 *
 * @type {number}
 */
const ERROR_SCROLL_BARS: number = 256;

/**
 * Function firstError
 *
 * @description
 * First control in error of an element, in document order. Every control of the catalogue and the
 * article editor carry `aria-invalid` with their message; what sits in a hidden part (the editor of the
 * other language, the tab of another document) is passed over.
 *
 * @param {Element | null | undefined} root - Element to search.
 *
 * @returns {HTMLElement | null} Control, or `null` when none shows an error.
 */
export function firstError(root: Element | null | undefined): HTMLElement | null {
  const controls: HTMLElement[] = [
    ...(root?.querySelectorAll<HTMLElement>('[aria-invalid="true"]') ?? []),
  ];
  return controls.find((control: HTMLElement): boolean => !control.closest('[hidden]')) ?? null;
}

/**
 * Function fits
 *
 * @description
 * Whether a control shows whole between the sticky header and the save bar. The body of an article
 * often does not: neither its message nor its borders are then sure to be in view.
 *
 * @param {HTMLElement} target - Control in error.
 *
 * @returns {boolean} Whether it fits.
 */
function fits(target: HTMLElement): boolean {
  const height: number = target.ownerDocument.defaultView?.innerHeight ?? 0;
  return target.offsetHeight <= height - ERROR_SCROLL_BARS;
}

/**
 * Function focusError
 *
 * @description
 * Focuses an element and scrolls it into view clear of the sticky header and of the save bar. For a
 * control taller than the space between them, the part at fault comes to the middle of the window, or
 * its message (`<id>-error`). The margin is set for this scroll only. An element behind an open dialog
 * is left alone: the dialog keeps the focus.
 *
 * @param {HTMLElement} target - Control in error, or the message that stands for it.
 * @param {HTMLElement | null} [part=null] - Part of the control at fault, when it is known.
 *
 * @returns {void}
 */
export function focusError(target: HTMLElement, part: HTMLElement | null = null): void {
  if (target.closest('[aria-hidden="true"]')) return;
  target.focus({ preventScroll: true });
  if (!fits(target)) {
    const shown: HTMLElement | null =
      part ?? target.ownerDocument.getElementById(`${target.id}-error`);
    if (shown) {
      shown.scrollIntoView({ block: 'center' });
      return;
    }
  }
  const margin: string = target.style.scrollMarginBlock;
  target.style.scrollMarginBlock = ERROR_SCROLL_MARGIN;
  target.scrollIntoView({ block: 'nearest' });
  target.style.scrollMarginBlock = margin;
}

/**
 * Function focusFirstError
 *
 * @description
 * Focuses the first field in error of a refused form once its messages, and the language they are in,
 * are rendered. It reads after the write phase in which the save bar returns the focus of a save, so
 * that the error has the last word; without a field in error the focus stays where it is.
 *
 * @param {Element} root - Form to search.
 * @param {Injector} injector - Injector of the form.
 *
 * @returns {void}
 */
export function focusFirstError(root: Element, injector: Injector): void {
  afterNextRender(
    {
      read: (): void => {
        const target: HTMLElement | null = firstError(root);
        if (target) focusError(target);
      },
    },
    { injector },
  );
}

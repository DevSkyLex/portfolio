import { DestroyRef, afterNextRender, type Injector } from '@angular/core';

/**
 * Function restoreFocus
 *
 * @description
 * Gives the keyboard a place once a rendering has taken away the element that held the focus: the first
 * match in the order of the page, passing over a hidden part. A focus that the user moved elsewhere
 * meanwhile stays there. An answer may come after the page is left: nothing happens then.
 *
 * @param {Element} root - Element that holds the place.
 * @param {string} selector - Places, one of which shows after the rendering.
 * @param {Injector} injector - Injector of the render hook.
 *
 * @returns {void}
 */
export function restoreFocus(root: Element, selector: string, injector: Injector): void {
  // The hook refuses a destroyed view with an error.
  if (injector.get<DestroyRef>(DestroyRef).destroyed) return;
  afterNextRender(
    {
      read: (): void => {
        const { activeElement, body }: Document = root.ownerDocument;
        if (activeElement && activeElement !== body) return;
        [...root.querySelectorAll<HTMLElement>(selector)]
          .find((place: HTMLElement): boolean => !place.closest('[hidden]'))
          ?.focus({ preventScroll: true });
      },
    },
    { injector },
  );
}

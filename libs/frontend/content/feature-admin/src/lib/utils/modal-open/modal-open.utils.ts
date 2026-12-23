/**
 * Function modalOpen
 *
 * @description
 * Whether a dialog covers the page. The save shortcut is listened on the window, so it also reaches the
 * page from a confirmation, a search or the texts of a figure, where nothing should be saved.
 *
 * @param {Document} document - Document of the page.
 * @param {Element | null} own - Panel of the page itself, which does not count.
 *
 * @returns {boolean} Whether one is open.
 */
export function modalOpen(document: Document, own: Element | null = null): boolean {
  return [...document.querySelectorAll('[aria-modal="true"]')].some(
    (modal: Element): boolean => !own?.contains(modal),
  );
}

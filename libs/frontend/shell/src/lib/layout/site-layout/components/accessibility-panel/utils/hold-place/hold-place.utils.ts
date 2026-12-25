/** What a reader reads, without the contents of an article, which stay in the window. */
const BLOCKS: string = 'main :is(h1, h2, h3, p, li, pre, img):not(nav *)';

/**
 * Function holdPlace
 *
 * @description
 * Notes what the reader sees, to put it back at the same height of the window once a setting has changed the size of the page: the
 * button of the footer that opened the panel, or the first block under the header.
 *
 * @param {Document} document - Page of the reader.
 * @param {HTMLElement | null} opener - Button that opened the panel.
 *
 * @returns {() => void} Scrolls the page by as much as the block has moved.
 */
export function holdPlace(document: Document, opener: HTMLElement | null): () => void {
  const view: Window | null = document.defaultView;
  const top = (element: Element): number => element.getBoundingClientRect().top;
  const start: number = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
  const block: Element | undefined = opener?.closest('footer')
    ? opener
    : Array.from(document.querySelectorAll(BLOCKS)).find((element: Element): boolean => {
        const box: DOMRect = element.getBoundingClientRect();
        return box.height > 0 && box.top >= start;
      });
  if (!view || !block) return (): void => undefined;
  const before: number = top(block);
  return (): void => {
    const moved: number = block.isConnected ? top(block) - before : 0;
    if (Math.abs(moved) > 1) view.scrollBy({ top: moved, behavior: 'instant' });
  };
}

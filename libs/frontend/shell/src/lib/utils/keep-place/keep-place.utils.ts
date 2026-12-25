/** `sessionStorage` key of the address and the position of the page that went away last in this tab. */
export const PLACE_STORAGE_KEY: string = 'place';

/**
 * Function keepPlace
 *
 * @description
 * Brings a reload back to its place in the page (D60). The router keeps the positions of its own pages in memory and turns
 * off the memory of the browser, that a page takes back as it goes away. Safari does not always use it: the page
 * then goes there itself.
 *
 * @param {Window} view - Window of the reader.
 *
 * @returns {void}
 */
export function keepPlace(view: Window & typeof globalThis): void {
  const address: string = view.location.pathname + view.location.search;
  try {
    const [last, top]: string[] = (view.sessionStorage.getItem(PLACE_STORAGE_KEY) ?? '').split(' ');
    const [visit]: PerformanceEntryList = view.performance.getEntriesByType('navigation');
    const reloaded: boolean = (visit as PerformanceNavigationTiming | undefined)?.type === 'reload';
    if (reloaded && last === address && !view.scrollY) {
      view.scrollTo({ top: Number(top) || 0, behavior: 'instant' });
    }
  } catch {
    // Storage refused: the browser alone keeps the place.
  }
  view.addEventListener('pagehide', (): void => {
    view.history.scrollRestoration = 'auto';
    try {
      const { pathname, search }: Location = view.location;
      view.sessionStorage.setItem(
        PLACE_STORAGE_KEY,
        `${pathname}${search} ${Math.round(view.scrollY)}`,
      );
    } catch {
      // The same.
    }
  });
  view.addEventListener('pageshow', ({ persisted }: PageTransitionEvent): void => {
    if (persisted) view.history.scrollRestoration = 'manual';
  });
}

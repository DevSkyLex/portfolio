/** What is above the window has arrived too: a jump to a section passes it without a frame in which it shows. */
const ABOVE: string = '100000px';

/**
 * Function followArrival
 *
 * @description
 * Says when an element comes into the window from below, once. An element that the window already shows, or has passed,
 * has arrived at once, so that nothing that the reader has seen disappears; so has every element in a browser without
 * `IntersectionObserver`.
 *
 * @param {HTMLElement} element - Element to follow, where it stands: a movement of its own delays its arrival.
 * @param {string} inside - How far above the bottom of the window its top must be, once it has waited.
 * @param {() => void} wait - The element is under the window, and will arrive later.
 * @param {(waited: boolean) => void} arrive - The element is in the window; `waited` says whether it came from below.
 * @returns {() => void} Stops following.
 */
export function followArrival(
  element: HTMLElement,
  inside: string,
  wait: () => void,
  arrive: (waited: boolean) => void,
): () => void {
  if (typeof IntersectionObserver === 'undefined') {
    arrive(false);
    return (): void => undefined;
  }
  let waited: boolean = false;
  const observer: IntersectionObserver = new IntersectionObserver(
    (entries: IntersectionObserverEntry[]): void => {
      const bottom: number = element.ownerDocument.defaultView?.innerHeight ?? 0;
      if (
        entries.some(
          ({ isIntersecting, boundingClientRect }: IntersectionObserverEntry): boolean =>
            // The first answer: the reader may already see it in the last pixels of the window.
            isIntersecting || (!waited && boundingClientRect.top < bottom),
        )
      ) {
        observer.disconnect();
        arrive(waited);
      } else if (!waited) {
        waited = true;
        wait();
      }
    },
    { rootMargin: `${ABOVE} 0px -${inside} 0px` },
  );
  observer.observe(element);
  return (): void => observer.disconnect();
}

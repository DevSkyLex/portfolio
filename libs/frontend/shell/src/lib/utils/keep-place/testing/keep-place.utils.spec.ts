import type { MockInstance } from 'vitest';
import {
  PLACE_STORAGE_KEY,
  keepPlace,
} from '@internal/web-shell/lib/utils/keep-place/keep-place.utils';

describe('keepPlace', (): void => {
  let scrollTo: MockInstance;

  beforeEach((): void => {
    scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation((): void => undefined);
  });

  afterEach((): void => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(performance, 'getEntriesByType');
    sessionStorage.clear();
    history.scrollRestoration = 'auto';
  });

  function visit(type: string): void {
    // Not in jsdom.
    Object.defineProperty(performance, 'getEntriesByType', {
      configurable: true,
      value: (): unknown[] => [{ type }],
    });
    keepPlace(window);
  }

  it('leaves the place of a page that goes away to the browser, and takes it back', (): void => {
    visit('navigate');
    history.scrollRestoration = 'manual';
    window.dispatchEvent(new Event('pagehide'));
    expect(history.scrollRestoration).toBe('auto');
    const back: Event = new Event('pageshow');
    Object.defineProperty(back, 'persisted', { value: true });
    window.dispatchEvent(back);
    expect(history.scrollRestoration).toBe('manual');
  });

  it('goes back to the place of a reload that the browser left at the top', (): void => {
    visit('navigate');
    vi.stubGlobal('scrollY', 2400.4);
    window.dispatchEvent(new Event('pagehide'));
    expect(sessionStorage.getItem(PLACE_STORAGE_KEY)).toBe('/ 2400');
    // Already there: nothing to do.
    visit('reload');
    expect(scrollTo).not.toHaveBeenCalled();
    vi.stubGlobal('scrollY', 0);
    visit('navigate');
    expect(scrollTo).not.toHaveBeenCalled();
    visit('reload');
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 2400, behavior: 'instant' });
  });

  it('ignores the place of another page, and a storage that is refused', (): void => {
    sessionStorage.setItem(PLACE_STORAGE_KEY, '/fr/faq 900');
    visit('reload');
    expect(scrollTo).not.toHaveBeenCalled();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation((): string => {
      throw new Error('refused');
    });
    expect((): void => visit('reload')).not.toThrow();
  });
});

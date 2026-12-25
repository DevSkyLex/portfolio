import type { MockInstance } from 'vitest';
import { holdPlace } from '@internal/web-shell/lib/layout/site-layout/components/accessibility-panel/utils/hold-place/hold-place.utils';

describe('holdPlace', (): void => {
  /** Top of each element in the window, by id. */
  let tops: Record<string, number>;
  let scrollBy: MockInstance;

  beforeEach((): void => {
    tops = { bar: 0, contents: 90, before: -200, read: 120, after: 500, settings: 700 };
    document.body.innerHTML = `<header id="bar"></header>
      <main><nav><ul><li id="contents"></li></ul></nav><p id="before"></p><p id="read"></p><p id="after"></p></main>
      <footer><button id="settings"></button></footer>`;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ): DOMRect {
      return new DOMRect(0, tops[this.id] ?? 0, 300, 80);
    });
    scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation((): void => undefined);
  });

  afterEach((): void => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it('puts the first block under the header back at its height', (): void => {
    const restore: () => void = holdPlace(document, null);
    restore();
    expect(scrollBy).not.toHaveBeenCalled();
    tops = { ...tops, contents: 95, before: 900, read: 1500, after: 2400 };
    restore();
    expect(scrollBy).toHaveBeenCalledExactlyOnceWith({ top: 1380, behavior: 'instant' });
  });

  it('holds the button of the footer that asked', (): void => {
    const restore: () => void = holdPlace(document, document.getElementById('settings'));
    tops['settings'] = 3700;
    restore();
    expect(scrollBy).toHaveBeenCalledExactlyOnceWith({ top: 3000, behavior: 'instant' });
  });
});

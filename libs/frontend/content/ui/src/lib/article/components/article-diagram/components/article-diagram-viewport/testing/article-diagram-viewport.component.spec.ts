import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { Mock } from 'vitest';
import { ArticleDiagramViewportComponent } from '@internal/content-web-ui/lib/article/components/article-diagram/components/article-diagram-viewport/article-diagram-viewport.component';
import type { RenderedDiagram } from '@internal/content-web-ui/lib/article/components/article-diagram/utils/mermaid-renderer/mermaid-renderer.utils';

const IMAGE: RenderedDiagram = {
  url: 'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%2F%3E',
  width: 500,
  height: 400,
  description: 'Flux de traitement',
};

/** Inset of the drawing on each side, set inline since jsdom has no stylesheet. */
const INSET: number = 10;

interface Frame {
  readonly fixture: ComponentFixture<ArticleDiagramViewportComponent>;
  readonly root: HTMLElement;
  readonly viewport: HTMLDivElement;
  readonly scrollBy: Mock<(options: ScrollToOptions) => void>;
  readonly scrollTo: Mock<(options: ScrollToOptions) => void>;
  readonly disconnect: Mock<() => void>;
  readonly button: (label: string) => HTMLButtonElement | null;
  /** Width of the image in px. */
  readonly drawn: () => number;
  /** Gives the drawing this room, insets aside, and reports the resize. */
  readonly resize: (width: number, maxHeight: number) => Promise<void>;
}

function mount(image: RenderedDiagram = IMAGE): Frame {
  const disconnect: Mock<() => void> = vi.fn();
  let notifyResize: () => void = (): void => undefined;
  vi.stubGlobal(
    'ResizeObserver',
    class implements ResizeObserver {
      public readonly observe: ResizeObserver['observe'] = vi.fn();
      public readonly unobserve: ResizeObserver['unobserve'] = vi.fn();
      public readonly disconnect: ResizeObserver['disconnect'] = disconnect;

      public constructor(callback: ResizeObserverCallback) {
        notifyResize = (): void => callback([], this);
      }
    },
  );
  const fixture: ComponentFixture<ArticleDiagramViewportComponent> = TestBed.createComponent(
    ArticleDiagramViewportComponent,
  );
  fixture.componentRef.setInput('image', image);
  fixture.componentRef.setInput('description', image.description);
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  const viewport: HTMLDivElement | null = root.querySelector('[role="region"]');
  const canvas: HTMLElement | null = root.querySelector('[role="region"] > div');
  const drawing: HTMLImageElement | null = root.querySelector('img');
  if (!viewport || !canvas || !drawing) throw new Error('Missing diagram viewport');
  canvas.style.paddingLeft = `${INSET}px`;
  const scrollBy: Mock<(options: ScrollToOptions) => void> = vi.fn();
  const scrollTo: Mock<(options: ScrollToOptions) => void> = vi.fn();
  Object.defineProperties(viewport, {
    scrollBy: { value: scrollBy },
    scrollTo: { value: scrollTo },
  });
  const drawn = (): number => Number.parseFloat(drawing.style.width);
  return {
    fixture,
    root,
    viewport,
    scrollBy,
    scrollTo,
    disconnect,
    button: (label: string): HTMLButtonElement | null =>
      root.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`),
    drawn,
    resize: async (width: number, maxHeight: number): Promise<void> => {
      const outerWidth: number = width + 2 * INSET;
      viewport.style.maxHeight = `${maxHeight + 2 * INSET}px`;
      Object.defineProperties(viewport, {
        offsetWidth: { configurable: true, value: outerWidth },
        clientWidth: { configurable: true, value: outerWidth },
      });
      const layout = async (): Promise<void> => {
        notifyResize();
        await fixture.whenStable();
        const height: number = Number.parseFloat(drawing.style.height);
        Object.defineProperties(viewport, {
          clientHeight: { configurable: true, value: Math.min(height, maxHeight) + 2 * INSET },
          scrollWidth: { configurable: true, value: Math.max(outerWidth, drawn() + 2 * INSET) },
          scrollHeight: { configurable: true, value: height + 2 * INSET },
        });
      };
      // The observer reports the frame, then the drawing that took its new size.
      await layout();
      await layout();
    },
  };
}

describe('ArticleDiagramViewportComponent', (): void => {
  afterEach((): void => {
    vi.unstubAllGlobals();
  });

  it.each([
    ['at its own size when the frame is larger', 900, 520, 500],
    ['at the width of the frame', 450, 520, 450],
    ['whole when its height is the limit', 900, 300, 375],
    ['no smaller than readable labels', 200, 520, 500 * (2 / 3)],
    ['at its width when showing it whole would make it unreadable', 450, 200, 450],
  ])(
    'opens the drawing %s',
    async (_label: string, width: number, maxHeight: number, drawn: number): Promise<void> => {
      const frame: Frame = mount();
      await frame.resize(width, maxHeight);
      expect(frame.drawn()).toBeCloseTo(drawn);
    },
  );

  it('follows the frame until the reader zooms, then keeps the chosen scale until the reset', async (): Promise<void> => {
    const frame: Frame = mount();
    await frame.resize(400, 520);
    expect(frame.drawn()).toBeCloseTo(400);
    await frame.resize(450, 520);
    expect(frame.drawn()).toBeCloseTo(450);

    frame.button('Zoom avant')?.click();
    await frame.fixture.whenStable();
    expect(frame.drawn()).toBeCloseTo(450 * 1.25);
    await frame.resize(400, 520);
    // A theme change draws the same diagram again.
    frame.fixture.componentRef.setInput('image', { ...IMAGE, url: `${IMAGE.url}#light` });
    await frame.fixture.whenStable();
    expect(frame.drawn()).toBeCloseTo(450 * 1.25);

    frame.button('Réinitialiser la vue')?.click();
    await frame.fixture.whenStable();
    expect(frame.drawn()).toBeCloseTo(400);
    expect(frame.scrollTo).toHaveBeenLastCalledWith({ left: 0, top: 0, behavior: 'instant' });
    await frame.resize(450, 520);
    expect(frame.drawn()).toBeCloseTo(450);
  });

  it('fits the drawing again when only the height of the window changes', async (): Promise<void> => {
    const frame: Frame = mount();
    await frame.resize(900, 300);
    expect(frame.drawn()).toBeCloseTo(375);
    // The frame hugs the fitted drawing: more room under it does not resize the frame.
    frame.viewport.style.maxHeight = `${520 + 2 * INSET}px`;
    window.dispatchEvent(new Event('resize'));
    await frame.fixture.whenStable();
    expect(frame.drawn()).toBeCloseTo(500);
  });

  it('keeps the arrows of an axis for a drawing that exceeds the frame on it', async (): Promise<void> => {
    const frame: Frame = mount();
    const names = (): (string | null)[] =>
      [...frame.root.querySelectorAll('[role="group"] button')].map(
        (button: Element): string | null => button.getAttribute('aria-label'),
      );
    const always: readonly string[] = ['Zoom arrière', 'Zoom avant', 'Réinitialiser la vue'];
    await frame.resize(900, 520);
    expect(names()).toEqual(always);
    expect(frame.viewport.hasAttribute('tabindex')).toBe(false);
    expect(frame.viewport.classList).toContain('overflow-x-hidden');
    expect(frame.viewport.classList).toContain('overflow-y-hidden');

    await frame.resize(200, 520);
    expect(names()).toEqual([...always, 'Vers la gauche', 'Vers la droite']);
    expect(frame.viewport.getAttribute('tabindex')).toBe('0');
    expect(frame.viewport.classList).toContain('overflow-x-auto');
    expect(frame.viewport.classList).toContain('overflow-y-hidden');

    await frame.resize(200, 100);
    expect(names()).toEqual([
      ...always,
      'Vers la gauche',
      'Vers la droite',
      'Vers le haut',
      'Vers le bas',
    ]);
  });

  it('updates the directions after scrolling and reaching an edge', async (): Promise<void> => {
    const { fixture, viewport, button: arrow, scrollBy, resize, disconnect }: Frame = mount();
    // The drawing, at its smallest fit of 333 x 267, exceeds the frame both ways.
    await resize(180, 140);
    expect(viewport.getAttribute('aria-label')).toBe(IMAGE.description);
    expect(arrow('Vers le haut')?.getAttribute('aria-disabled')).toBe('true');
    expect(arrow('Vers la gauche')?.getAttribute('aria-disabled')).toBe('true');
    expect(arrow('Vers la droite')?.getAttribute('aria-disabled')).toBe('false');
    expect(arrow('Vers le bas')?.getAttribute('aria-disabled')).toBe('false');
    arrow('Vers la droite')?.click();
    arrow('Vers le bas')?.click();
    expect(scrollBy).toHaveBeenNthCalledWith(1, { left: 110, top: 0 });
    expect(scrollBy).toHaveBeenNthCalledWith(2, { left: 0, top: 88 });

    viewport.scrollLeft = 200;
    viewport.scrollTop = 160;
    viewport.dispatchEvent(new Event('scroll'));
    await fixture.whenStable();
    expect(arrow('Vers la droite')?.getAttribute('aria-disabled')).toBe('true');
    expect(arrow('Vers le bas')?.getAttribute('aria-disabled')).toBe('true');
    arrow('Vers la droite')?.click();
    expect(scrollBy).toHaveBeenCalledTimes(2);
    arrow('Vers la gauche')?.click();
    arrow('Vers le haut')?.click();
    expect(scrollBy).toHaveBeenNthCalledWith(3, { left: -110, top: 0 });
    expect(scrollBy).toHaveBeenNthCalledWith(4, { left: 0, top: -88 });

    fixture.destroy();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});

import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { Mock } from 'vitest';
import { ArticleDiagramViewportComponent } from '@internal/content-web-ui/lib/article/components/article-diagram/components/article-diagram-viewport/article-diagram-viewport.component';
import type { DiagramSize } from '@internal/content-web-ui/lib/article/components/article-diagram/models/diagram-size/diagram-size.interface';

const SIZE: DiagramSize = { width: 500, height: 400 };
const DESCRIPTION: string = 'Flux de traitement';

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
  /** Width of the drawing in px, at a text size of 16 px. */
  readonly drawn: () => number;
  /** Gives the drawing this room, insets aside, and reports the resize. */
  readonly resize: (width: number, maxHeight: number) => Promise<void>;
}

function mount(expanded: boolean = false): Frame {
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
  fixture.componentRef.setInput('size', SIZE);
  fixture.componentRef.setInput('description', DESCRIPTION);
  fixture.componentRef.setInput('expanded', expanded);
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  const viewport: HTMLDivElement | null = root.querySelector('[role="region"]');
  const canvas: HTMLElement | null = root.querySelector('[role="region"] > div');
  const drawing: HTMLElement | null = root.querySelector('[data-slot="diagram-drawing"]');
  if (!viewport || !canvas || !drawing) throw new Error('Missing diagram viewport');
  canvas.style.paddingLeft = `${INSET}px`;
  const scrollBy: Mock<(options: ScrollToOptions) => void> = vi.fn();
  const scrollTo: Mock<(options: ScrollToOptions) => void> = vi.fn();
  Object.defineProperties(viewport, {
    scrollBy: { value: scrollBy },
    scrollTo: { value: scrollTo },
  });
  const scale = (): number => Number.parseFloat(drawing.style.fontSize);
  const drawn = (): number => SIZE.width * scale();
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
        const height: number = SIZE.height * scale();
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

  it.each([
    ['whole, larger than its own size', 900, 600, 750],
    ['no larger than twice its own size', 1600, 1200, 1000],
    ['at the width of the window while its labels stay readable', 400, 900, 400],
    ['at its own size when the width of the window would make it unreadable', 300, 900, 500],
    ['at its own size when only its height exceeds the window', 900, 340, 500],
  ])(
    'opens an enlarged drawing %s',
    async (_label: string, width: number, maxHeight: number, drawn: number): Promise<void> => {
      const frame: Frame = mount(true);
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
    frame.fixture.componentRef.setInput('size', { ...SIZE });
    await frame.fixture.whenStable();
    expect(frame.drawn()).toBeCloseTo(450 * 1.25);

    frame.button('Réinitialiser la vue')?.click();
    await frame.fixture.whenStable();
    expect(frame.drawn()).toBeCloseTo(400);
    expect(frame.scrollTo).toHaveBeenLastCalledWith({ left: 0, top: 0, behavior: 'instant' });
    await frame.resize(450, 520);
    expect(frame.drawn()).toBeCloseTo(450);
  });

  it('lets the stylesheet fit the drawing until the frame is measured', async (): Promise<void> => {
    const frame: Frame = mount();
    const drawing: HTMLElement | null = frame.root.querySelector('[data-slot="diagram-drawing"]');
    expect(drawing?.style.fontSize).toBe('var(--fit)');
    await frame.resize(900, 520);
    expect(drawing?.style.fontSize).toBe('1rem');
  });

  it('measures the room in the text size of the reader (D60)', async (): Promise<void> => {
    document.documentElement.style.fontSize = '32px';
    try {
      const frame: Frame = mount();
      await frame.resize(800, 1200);
      expect(frame.drawn()).toBeCloseTo(400);
    } finally {
      document.documentElement.style.removeProperty('font-size');
    }
  });

  it('shows a caption only when it has a text', async (): Promise<void> => {
    const frame: Frame = mount();
    expect(frame.root.querySelector('figcaption')).toBeNull();
    frame.fixture.componentRef.setInput('caption', 'Deux services.');
    await frame.fixture.whenStable();
    expect(frame.root.querySelector('figure > figcaption')?.textContent).toBe('Deux services.');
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
    expect(viewport.getAttribute('aria-label')).toBe(DESCRIPTION);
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

  it.each([
    ['its release', 'lostpointercapture'],
    ['a move without a button, its release having been missed', 'pointermove'],
  ])(
    'drags a drawing that exceeds the frame with the mouse, until %s',
    async (_label: string, end: string): Promise<void> => {
      const { fixture, viewport, scrollTo, resize }: Frame = mount();
      const canvas: HTMLElement | null = viewport.querySelector(':scope > div');
      if (!canvas) throw new Error('Missing canvas');
      const capture: Mock<(pointer: number) => void> = vi.fn();
      Object.defineProperty(canvas, 'setPointerCapture', { value: capture });
      const send = async (type: string, options: PointerEventInit = {}): Promise<void> => {
        canvas.dispatchEvent(
          new PointerEvent(type, { pointerId: 3, pointerType: 'mouse', ...options }),
        );
        await fixture.whenStable();
      };

      await resize(900, 520);
      await send('pointerdown', { clientX: 100, clientY: 100 });
      expect(capture).not.toHaveBeenCalled();
      expect(canvas.classList).not.toContain('cursor-grab');

      await resize(180, 140);
      expect(canvas.classList).toContain('cursor-grab');
      await send('pointerdown', { pointerType: 'touch' });
      await send('pointerdown', { button: 2 });
      expect(capture).not.toHaveBeenCalled();

      viewport.scrollLeft = 20;
      viewport.scrollTop = 10;
      await send('pointerdown', { clientX: 100, clientY: 100 });
      expect(capture).toHaveBeenCalledExactlyOnceWith(3);
      expect(canvas.classList).toContain('cursor-grabbing');
      await send('pointermove', { buttons: 1, clientX: 60, clientY: 95 });
      expect(scrollTo).toHaveBeenLastCalledWith({ left: 60, top: 15, behavior: 'instant' });
      // The wheel scrolls the frame during the drag.
      viewport.scrollTop = 40;
      await send('pointermove', { buttons: 1, clientX: 60, clientY: 94 });
      expect(scrollTo).toHaveBeenLastCalledWith({ left: 60, top: 46, behavior: 'instant' });
      // Only the width exceeds the frame now.
      await resize(180, 520);
      await send('pointermove', { buttons: 1, clientX: 50, clientY: 90 });
      expect(scrollTo).toHaveBeenLastCalledWith({ left: 70, behavior: 'instant' });

      await send(end);
      expect(canvas.classList).toContain('cursor-grab');
      scrollTo.mockClear();
      await send('pointermove', { buttons: 1, clientX: 0, clientY: 0 });
      expect(scrollTo).not.toHaveBeenCalled();
    },
  );
});

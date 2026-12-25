import { Component, signal, type WritableSignal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { MotionService } from '@internal/ui/lib/motion/motion.service';
import { TextRevealDirective } from '@internal/ui/lib/text-reveal/text-reveal.directive';
import type { TextUnit } from '@internal/ui/lib/text-reveal/utils/text-pieces/text-pieces.utils';

/** A text of two colours. */
@Component({
  imports: [TextRevealDirective],
  template: `<h2 [uiTextReveal]="unit()">Deux mots <span style="color: red">roux</span></h2>`,
})
class HostComponent {
  public readonly unit: WritableSignal<TextUnit> = signal<TextUnit>('letters');
}

/** Width of every letter of the test. */
const LETTER: number = 10;

describe('TextRevealDirective', (): void => {
  let notify: (isIntersecting: boolean, top?: number) => void;
  let moves: { onfinish: (() => void) | null; delay: number }[];

  beforeEach((): void => {
    moves = [];
    vi.stubGlobal('matchMedia', (): object => ({ matches: false }));
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        public readonly disconnect: ReturnType<typeof vi.fn> = vi.fn();
        public readonly observe: ReturnType<typeof vi.fn> = vi.fn();

        public constructor(callback: IntersectionObserverCallback) {
          notify = (isIntersecting: boolean, top: number = window.innerHeight + 1): void =>
            callback(
              [{ isIntersecting, boundingClientRect: { top } } as IntersectionObserverEntry],
              {} as IntersectionObserver,
            );
        }
      },
    );
    // jsdom draws nothing: each letter of a text node takes its place on one line.
    Range.prototype.getBoundingClientRect = function (this: Range): DOMRect {
      return new DOMRect(this.startOffset * LETTER, 5, LETTER, 20);
    };
    HTMLElement.prototype.animate = function (_frames: unknown, options: unknown): Animation {
      const move: { onfinish: (() => void) | null; delay: number } = {
        onfinish: null,
        delay: (options as KeyframeAnimationOptions).delay as number,
      };
      moves.push(move);
      return move as unknown as Animation;
    };
  });

  afterEach((): void => {
    document.documentElement.removeAttribute('data-motion');
    Reflect.deleteProperty(Range.prototype, 'getBoundingClientRect');
    Reflect.deleteProperty(HTMLElement.prototype, 'animate');
    vi.unstubAllGlobals();
  });

  async function render(unit: TextUnit = 'letters'): Promise<HTMLElement> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentInstance.unit.set(unit);
    await fixture.whenStable();
    return fixture.nativeElement.querySelector('h2');
  }

  const copy = (text: HTMLElement): HTMLElement | null =>
    text.querySelector<HTMLElement>(':scope > [aria-hidden]');

  it('moves a hidden copy, letter by letter, then leaves the text alone', async (): Promise<void> => {
    const text: HTMLElement = await render();
    notify(false);
    expect(text.hasAttribute('data-waiting')).toBe(true);
    expect(text.textContent).toBe('Deux mots roux');
    notify(true);
    expect(text.hasAttribute('data-waiting')).toBe(false);
    expect(text.hasAttribute('data-rising')).toBe(true);
    expect(copy(text)?.textContent).toBe('Deuxmotsroux');
    expect(moves.map(({ delay }: { delay: number }): number => delay).slice(0, 3)).toEqual([
      0, 33, 66,
    ]);
    moves[moves.length - 1]?.onfinish?.();
    expect(copy(text)).toBeNull();
    expect(text.hasAttribute('data-rising')).toBe(false);
    expect(text.textContent).toBe('Deux mots roux');
  });

  it('keeps each word whole, with its place and its colour', async (): Promise<void> => {
    const text: HTMLElement = await render('words');
    notify(false);
    notify(true);
    const words: HTMLElement[] = Array.from(copy(text)?.children ?? []) as HTMLElement[];
    expect(words.map((word: HTMLElement): string | null => word.textContent)).toEqual([
      'Deux',
      'mots',
      'roux',
    ]);
    expect(words[1]?.style.left).toBe('50px');
    expect(words[1]?.style.width).toBe('40px');
    expect(words[2]?.style.color).toBe('rgb(255, 0, 0)');
  });

  it('never hides a text that the window already shows', async (): Promise<void> => {
    const text: HTMLElement = await render();
    notify(true);
    expect(text.hasAttribute('data-waiting')).toBe(false);
    expect(copy(text)).toBeNull();
  });

  it('ends when the width of the text changes, not its height alone', async (): Promise<void> => {
    let resize: () => void = (): void => undefined;
    const disconnect: ReturnType<typeof vi.fn> = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        public readonly observe: ReturnType<typeof vi.fn> = vi.fn();
        public readonly disconnect: ReturnType<typeof vi.fn> = disconnect;

        public constructor(callback: () => void) {
          resize = callback;
        }
      },
    );
    const text: HTMLElement = await render();
    notify(false);
    notify(true);
    resize();
    expect(copy(text)).not.toBeNull();
    Object.defineProperty(text, 'clientWidth', { value: 320 });
    resize();
    expect(copy(text)).toBeNull();
    expect(text.hasAttribute('data-rising')).toBe(false);
    expect(disconnect).toHaveBeenCalled();
  });

  it('stops where it is as soon as the reader asks for less motion', async (): Promise<void> => {
    const text: HTMLElement = await render();
    notify(false);
    notify(true);
    TestBed.inject(MotionService).ask(true);
    TestBed.tick();
    expect(copy(text)).toBeNull();
    expect(text.hasAttribute('data-rising')).toBe(false);
  });
});

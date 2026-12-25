import { Component, signal, type WritableSignal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { MotionService } from '@internal/ui/lib/motion/motion.service';
import { StraightenDirective } from '@internal/ui/lib/straighten/straighten.directive';

/** A picture of an article. */
@Component({
  imports: [StraightenDirective],
  template: `<figure><img [uiStraighten]="name()" alt="" /></figure>`,
})
class HostComponent {
  public readonly name: WritableSignal<string | null> = signal<string | null>(null);
}

describe('StraightenDirective', (): void => {
  let notify: ((isIntersecting: boolean) => void) | null;
  let top: number;

  beforeEach((): void => {
    [notify, top] = [null, 1200];
    vi.stubGlobal('innerHeight', 1000);
    vi.stubGlobal('matchMedia', (): object => ({ matches: false }));
    // Only its place says where it is: the picture itself moves.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ): DOMRect {
      return new DOMRect(0, this.tagName === 'FIGURE' ? top : -5000, 900, 500);
    });
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        public readonly disconnect: () => void = vi.fn();
        public readonly observe: () => void = vi.fn();

        public constructor(tell: (entries: Partial<IntersectionObserverEntry>[]) => void) {
          notify = (isIntersecting: boolean): void =>
            tell([{ isIntersecting, boundingClientRect: new DOMRect(0, top, 900, 500) }]);
        }
      },
    );
  });

  afterEach((): void => {
    document.documentElement.removeAttribute('data-motion');
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function render(name: string | null = '/media/a.webp'): Promise<HTMLElement> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentInstance.name.set(name);
    await fixture.whenStable();
    return fixture.nativeElement.querySelector('img');
  }

  /** Scrolls the page until the place of the picture is at `to`, and says how straight it is. */
  function scroll(picture: HTMLElement, to: number): string {
    top = to;
    document.dispatchEvent(new Event('scroll'));
    return picture.hasAttribute('data-waiting')
      ? picture.style.getPropertyValue('--straight')
      : 'flat';
  }

  it('straightens with the scroll, never twists again, and stays flat once it is', async (): Promise<void> => {
    const picture: HTMLElement = await render();
    notify?.(false);
    expect(scroll(picture, 1100)).toBe('');
    top = 930;
    notify?.(true);
    expect(scroll(picture, 930)).toBe('0.1');
    expect(scroll(picture, 650)).toBe('0.5');
    // The reader goes back up, until it is out of the window, then comes again.
    expect(scroll(picture, 900)).toBe('0.5');
    expect(scroll(picture, 1300)).toBe('0.5');
    expect(scroll(picture, 580)).toBe('0.6');
    expect(scroll(picture, 290)).toBe('flat');
    expect(picture.style.getPropertyValue('--straight')).toBe('');
    expect(scroll(picture, 1300)).toBe('flat');
    expect(scroll(picture, 800)).toBe('flat');
  });

  it('follows a window that grows, and stays as straight as it was in one that shrinks', async (): Promise<void> => {
    const picture: HTMLElement = await render();
    notify?.(false);
    top = 930;
    notify?.(true);
    const resize = (height: number): string => {
      vi.stubGlobal('innerHeight', height);
      window.dispatchEvent(new Event('resize'));
      return picture.hasAttribute('data-waiting')
        ? picture.style.getPropertyValue('--straight')
        : 'flat';
    };
    expect(resize(1000)).toBe('0.1');
    expect(Number(resize(1240))).toBeCloseTo(0.357, 3);
    expect(Number(resize(1000))).toBeCloseTo(0.357, 3);
    expect(resize(3200)).toBe('flat');
  });

  it('is flat for a reader who comes back to its page, and not on another one', async (): Promise<void> => {
    await render();
    notify?.(false);
    notify?.(true);
    notify = null;
    await render();
    expect(notify).toBeNull();
    // Another picture of the page, then the same one in another article.
    await render('/media/b.webp');
    expect(notify).not.toBeNull();
    notify = null;
    history.replaceState(null, '', '/other');
    await render();
    expect(notify).not.toBeNull();
    history.replaceState(null, '', '/');
  });

  it('is flat at once after a jump further down', async (): Promise<void> => {
    const picture: HTMLElement = await render();
    notify?.(false);
    top = -4000;
    notify?.(true);
    expect(picture.hasAttribute('data-waiting')).toBe(false);
  });

  it('never twists what the window already shows', async (): Promise<void> => {
    top = 900;
    const picture: HTMLElement = await render();
    notify?.(true);
    expect(scroll(picture, 1200)).toBe('flat');
    expect(scroll(picture, 900)).toBe('flat');
  });

  it('stays still where the page does not move its pictures, and with less motion', async (): Promise<void> => {
    await render(null);
    expect(notify).toBeNull();
    const picture: HTMLElement = await render();
    notify?.(false);
    top = 650;
    notify?.(true);
    expect(scroll(picture, 650)).toBe('0.5');
    TestBed.inject(MotionService).ask(true);
    TestBed.tick();
    expect(scroll(picture, 600)).toBe('flat');
    notify = null;
    await render('/media/b.webp');
    expect(notify).toBeNull();
  });
});

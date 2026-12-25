import { Component } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { MotionService } from '@internal/ui/lib/motion/motion.service';
import { RevealDirective } from '@internal/ui/lib/reveal/reveal.directive';

/** A block of a page. */
@Component({ imports: [RevealDirective], template: `<section uiReveal>Projects</section>` })
class HostComponent {}

describe('RevealDirective', (): void => {
  let notify: (isIntersecting: boolean, top?: number) => void;
  let margin: string | undefined;
  const stop: ReturnType<typeof vi.fn> = vi.fn();

  beforeEach((): void => {
    stop.mockClear();
    vi.stubGlobal('matchMedia', (): object => ({ matches: false }));
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        public readonly disconnect: ReturnType<typeof vi.fn> = stop;
        public readonly observe: ReturnType<typeof vi.fn> = vi.fn();

        public constructor(
          callback: IntersectionObserverCallback,
          options: IntersectionObserverInit,
        ) {
          margin = options.rootMargin;
          notify = (isIntersecting: boolean, top: number = window.innerHeight + 1): void =>
            callback(
              [{ isIntersecting, boundingClientRect: { top } } as IntersectionObserverEntry],
              {} as IntersectionObserver,
            );
        }
      },
    );
  });

  afterEach((): void => {
    document.documentElement.removeAttribute('data-motion');
    vi.unstubAllGlobals();
  });

  async function render(): Promise<HTMLElement> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    return fixture.nativeElement.querySelector('section');
  }

  it('waits under the window, then arrives once', async (): Promise<void> => {
    const section: HTMLElement = await render();
    expect(section.hasAttribute('data-waiting')).toBe(false);
    notify(false);
    expect(section.hasAttribute('data-waiting')).toBe(true);
    notify(true);
    expect(section.hasAttribute('data-waiting')).toBe(false);
    expect(section.hasAttribute('data-in')).toBe(true);
    expect(stop).toHaveBeenCalled();
  });

  it('never hides a block that the window already shows, or has passed', async (): Promise<void> => {
    const section: HTMLElement = await render();
    // What stands above the window counts as in it.
    expect(margin).toMatch(/^\d{5,}px 0px -0px 0px$/);
    notify(true);
    expect(section.hasAttribute('data-waiting')).toBe(false);
    expect(section.hasAttribute('data-in')).toBe(true);
  });

  it('leaves in place a block of which the window already shows the top', async (): Promise<void> => {
    const section: HTMLElement = await render();
    // Within the margin that a block still under the window has to cross.
    notify(false, window.innerHeight - 20);
    expect(section.hasAttribute('data-waiting')).toBe(false);
    expect(section.hasAttribute('data-in')).toBe(true);
    expect(stop).toHaveBeenCalled();
  });

  it('stops waiting as soon as the reader asks for less motion', async (): Promise<void> => {
    const section: HTMLElement = await render();
    notify(false);
    TestBed.inject(MotionService).ask(true);
    TestBed.tick();
    expect(section.hasAttribute('data-waiting')).toBe(false);
    expect(section.hasAttribute('data-in')).toBe(true);
  });

  it('shows at once with less motion, and without an observer', async (): Promise<void> => {
    vi.stubGlobal('matchMedia', (): object => ({ matches: true }));
    expect((await render()).hasAttribute('data-in')).toBe(true);
    TestBed.resetTestingModule();
    vi.stubGlobal('matchMedia', (): object => ({ matches: false }));
    vi.stubGlobal('IntersectionObserver', undefined);
    expect((await render()).hasAttribute('data-in')).toBe(true);
  });
});

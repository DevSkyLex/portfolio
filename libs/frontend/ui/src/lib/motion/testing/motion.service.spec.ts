import { TestBed } from '@angular/core/testing';
import { MotionService } from '@internal/ui/lib/motion/motion.service';

describe('MotionService', (): void => {
  const root: HTMLElement = document.documentElement;
  let device: EventTarget;

  beforeEach((): void => {
    device = Object.assign(new EventTarget(), { matches: false });
    vi.stubGlobal('matchMedia', (): EventTarget => device);
  });

  afterEach((): void => {
    root.removeAttribute('data-motion');
    vi.unstubAllGlobals();
  });

  it('follows the choice of the reader, and tells it to the stylesheets', (): void => {
    const motion: MotionService = TestBed.inject(MotionService);
    expect(motion.less()).toBe(false);
    motion.ask(true);
    expect(motion.less()).toBe(true);
    expect(root.getAttribute('data-motion')).toBe('less');
    motion.ask(false);
    expect(motion.less()).toBe(false);
    expect(root.hasAttribute('data-motion')).toBe(false);
  });

  it('starts from the choice that the page already carries', (): void => {
    root.setAttribute('data-motion', 'less');
    expect(TestBed.inject(MotionService).less()).toBe(true);
  });

  it('follows the device, whatever the reader chose on the site', (): void => {
    const motion: MotionService = TestBed.inject(MotionService);
    device.dispatchEvent(Object.assign(new Event('change'), { matches: true }));
    expect(motion.less()).toBe(true);
    motion.ask(false);
    expect(motion.less()).toBe(true);
    device.dispatchEvent(Object.assign(new Event('change'), { matches: false }));
    expect(motion.less()).toBe(false);
  });

  it('does not play the entrances again once the motion is back', (): void => {
    const page: { finish: ReturnType<typeof vi.fn>; animationName: string }[] = [
      { finish: vi.fn(), animationName: 'arrive' },
      { finish: vi.fn(), animationName: 'cue' },
    ];
    Object.assign(document, { getAnimations: (): unknown => page });
    const calls = (): number[] => page.map(({ finish }): number => finish.mock.calls.length);
    try {
      const motion: MotionService = TestBed.inject(MotionService);
      // The start of the application: the first screen is still coming in.
      motion.ask(false);
      expect(calls()).toEqual([0, 0]);
      motion.ask(true);
      motion.ask(false);
      expect(calls()).toEqual([1, 0]);
      device.dispatchEvent(Object.assign(new Event('change'), { matches: false }));
      expect(calls()).toEqual([2, 0]);
    } finally {
      Reflect.deleteProperty(document, 'getAnimations');
    }
  });

  it('lets everything move where the device cannot answer', (): void => {
    vi.stubGlobal('matchMedia', undefined);
    expect(TestBed.inject(MotionService).less()).toBe(false);
  });
});

import type { VitestUtils } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { MotionService } from '@internal/ui/lib/motion/motion.service';
import {
  TileMotionService,
  type MovingTile,
} from '@internal/ui/lib/tile/services/tile-motion/tile-motion.service';

/** What the observer of the window says of a place. */
type Sight = (place: HTMLElement, seen: boolean, left?: number) => void;

const box = (left: number): DOMRect => new DOMRect(left, 0, 400, 225);

/** Tile whose place stands at `left` in a window of 1000 px. */
function tile(left: number = 80, name: string = `at ${left}`): MovingTile {
  const [place, frame, ground]: HTMLElement[] = [0, 1, 2].map((): HTMLElement =>
    document.createElement('div'),
  ) as [HTMLElement, HTMLElement, HTMLElement];
  vi.spyOn(place as HTMLElement, 'getBoundingClientRect').mockReturnValue(box(left));
  return { name, place, frame, ground } as MovingTile;
}

describe('TileMotionService', (): void => {
  let see: Sight;
  let unobserve: ReturnType<typeof vi.fn>;
  let frames: FrameRequestCallback[];
  let time: number;

  /** Scrolls the page to `y`, then draws one frame. */
  const scroll = (y: number): void => {
    vi.stubGlobal('scrollY', y);
    document.dispatchEvent(new Event('scroll'));
    draw();
  };
  const draw = (): void => {
    time += 1000 / 60;
    frames.splice(0).forEach((frame: FrameRequestCallback): void => frame(time));
  };

  beforeEach((): void => {
    [frames, time] = [[], 1000];
    unobserve = vi.fn();
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000);
    vi.stubGlobal('scrollY', 0);
    vi.stubGlobal('innerHeight', 800);
    vi.stubGlobal('matchMedia', (): object => ({ matches: false }));
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback): number =>
      frames.push(frame),
    );
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        public readonly observe: () => void = vi.fn();
        public readonly unobserve: (place: Element) => void = unobserve as () => void;
        public readonly disconnect: () => void = vi.fn();

        public constructor(tell: (entries: Partial<IntersectionObserverEntry>[]) => void) {
          see = (target: HTMLElement, isIntersecting: boolean, left: number = 80): void =>
            tell([{ target, isIntersecting, boundingClientRect: box(left) }]);
        }
      },
    );
  });

  afterEach((): VitestUtils => {
    document.documentElement.removeAttribute('data-motion');
    vi.unstubAllGlobals();
    return vi.restoreAllMocks();
  });

  it('opens a tile the first time that it comes into the window, from the half that it stands in', (): void => {
    const motion: TileMotionService = TestBed.inject(TileMotionService);
    const moving: MovingTile = tile();
    motion.follow(moving, box(80));
    expect(moving.place.hasAttribute('data-in')).toBe(false);
    expect(moving.place.style.getPropertyValue('--side')).toBe('-1');
    see(moving.place, false);
    expect(moving.place.hasAttribute('data-in')).toBe(false);
    // A filter has moved it to the other column while it was out of sight.
    see(moving.place, true, 520);
    expect(moving.place.hasAttribute('data-in')).toBe(true);
    expect(moving.place.style.getPropertyValue('--side')).toBe('1');
    // On the axis, on a phone, it keeps the side that it inherits.
    const phone: MovingTile = tile(300);
    motion.follow(phone, box(80));
    see(phone.place, true, 300);
    expect(phone.place.style.getPropertyValue('--side')).toBe('');
  });

  it('moves a tile once: it stays open and flat after it has crossed the window', (): void => {
    const motion: TileMotionService = TestBed.inject(TileMotionService);
    const moving: MovingTile = tile();
    motion.follow(moving, box(80));
    see(moving.place, true);
    [40, 80].forEach(scroll);
    expect(moving.frame.style.transform).toMatch(/^matrix3d\(/);
    see(moving.place, false);
    expect(unobserve).toHaveBeenCalledWith(moving.place);
    see(moving.place, true);
    [120, 160].forEach(scroll);
    expect(moving.place.hasAttribute('data-in')).toBe(true);
    expect(moving.frame.style.transform).toBe('');
  });

  it('knows a tile again when its page is drawn again, and opens it on another page', (): void => {
    const motion: TileMotionService = TestBed.inject(TileMotionService);
    const [first, again, elsewhere, other]: MovingTile[] = [
      tile(80, 'atlas'),
      tile(80, 'atlas'),
      tile(80, 'atlas'),
      tile(80, 'relay'),
    ] as [MovingTile, MovingTile, MovingTile, MovingTile];
    const opens = (moving: MovingTile | undefined): boolean => {
      if (!moving) throw new Error('No tile');
      motion.follow(moving, box(80));
      return !moving.place.hasAttribute('data-in');
    };
    expect(opens(first)).toBe(true);
    see(first?.place as HTMLElement, true);
    expect(opens(again)).toBe(false);
    // Without the transition, which would show it closed.
    expect(again?.place.style.getPropertyValue('--tile-time')).toBe('0s');
    expect(opens(other)).toBe(true);
    const here: string = location.pathname;
    history.replaceState(null, '', '/fr/projects');
    expect(opens(elsewhere)).toBe(true);
    history.replaceState(null, '', here);
  });

  it('bends the tiles in sight while the page scrolls, then lets them flat and rests', (): void => {
    const motion: TileMotionService = TestBed.inject(TileMotionService);
    const [seen, hidden]: [MovingTile, MovingTile] = [tile(), tile(520)];
    motion.follow(seen, box(80));
    motion.follow(hidden, box(520));
    see(seen.place, true);
    [40, 80, 120, 160, 200, 240].forEach(scroll);
    expect(seen.frame.style.transform).toMatch(/^matrix3d\(/);
    expect(hidden.frame.style.transform).toBe('');
    for (let count: number = 0; count < 60 && frames.length; count++) draw();
    expect(frames).toEqual([]);
    expect(seen.frame.style.transform).toBe('');
    expect(seen.ground.style.clipPath).toBe('');
  });

  it('counts the speed from the last place of the page, however far it went without a tile', (): void => {
    const motion: TileMotionService = TestBed.inject(TileMotionService);
    const moving: MovingTile = tile();
    motion.follow(moving, box(80));
    scroll(700);
    expect(frames).toEqual([]);
    see(moving.place, true);
    scroll(701);
    // One pixel in a frame: the tile is as good as flat.
    expect(Number(moving.frame.style.transform.split(',')[5])).toBeCloseTo(1, 2);
    expect(moving.ground.style.clipPath).toBe('');
  });

  it('stays flat after a jump of the page, and with less motion', (): void => {
    const motion: TileMotionService = TestBed.inject(TileMotionService);
    const moving: MovingTile = tile();
    motion.follow(moving, box(80));
    see(moving.place, true);
    scroll(4000);
    draw();
    expect(moving.frame.style.transform).toBe('');
    TestBed.inject(MotionService).ask(true);
    scroll(4060);
    expect(moving.frame.style.transform).toBe('');
    expect(frames).toEqual([]);
  });

  it('forgets a tile that goes away, and flattens the one that leaves the window', (): void => {
    const motion: TileMotionService = TestBed.inject(TileMotionService);
    const [leaving, gone]: [MovingTile, MovingTile] = [tile(), tile(520)];
    motion.follow(leaving, box(80));
    const stop: () => void = motion.follow(gone, box(520));
    see(leaving.place, true);
    see(gone.place, true);
    stop();
    expect(unobserve).toHaveBeenCalledWith(gone.place);
    [40, 80].forEach(scroll);
    expect(gone.frame.style.transform).toBe('');
    expect(leaving.frame.style.transform).not.toBe('');
    see(leaving.place, false);
    expect(leaving.frame.style.transform).toBe('');
  });

  it('shows a tile at once in a browser that cannot say what is in sight', (): void => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const moving: MovingTile = tile();
    TestBed.inject(TileMotionService).follow(moving, box(80))();
    expect(moving.place.hasAttribute('data-in')).toBe(true);
  });
});

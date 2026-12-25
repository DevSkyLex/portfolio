import { DestroyRef, DOCUMENT, inject, Injectable } from '@angular/core';
import { MotionService } from '@internal/ui/lib/motion/motion.service';
import {
  bendStrength,
  bendTile,
  type TileBend,
  type WindowSize,
} from '@internal/ui/lib/tile/utils/tile-bend/tile-bend.utils';

/** Tile that moves. */
export interface MovingTile {
  /** What tells it from the other tiles of its page, also when the page is drawn again. */
  readonly name: string;
  /** Its place in the page, which stays still: the only element that is measured. */
  readonly place: HTMLElement;
  /** What moves in it. */
  readonly frame: HTMLElement;
  /** Ground of the tile, in the frame, whose sides are hollowed. */
  readonly ground: HTMLElement;
}

/** Strength under which the tiles are flat again. */
const FLAT: number = 0.0005;

/** Distance from the axis of the window, as a part of its width, under which a tile has no side of its own. */
const CENTRED: number = 0.05;

/** Length of the first frame of a scroll (ms), whose start is unknown. */
const FRAME: number = 1000 / 60;

/**
 * Service TileMotionService
 * @class TileMotionService
 *
 * @description
 * Moves each tile of the publications once, the first time that it crosses the window (D59). It opens (`data-in` on its place)
 * from the half of the window that it stands in (`--side`: -1 on the left, 1 on the right), and bends with the speed of the page
 * (`bendTile`) until it leaves the window. Then it stays as it is, also when the reader comes back to its page. One loop for all
 * of them, that runs only while the page scrolls and never checks the page. A reader who asked for less motion gets flat tiles.
 */
@Injectable({ providedIn: 'root' })
export class TileMotionService {
  // #region Properties
  private readonly page: Document = inject<Document>(DOCUMENT);

  private readonly motion: MotionService = inject<MotionService>(MotionService);

  private readonly tiles: Map<Element, MovingTile> = new Map<Element, MovingTile>();

  /** Tiles that have opened, by page and name. */
  private readonly opened: Set<string> = new Set<string>();

  /** Tiles that cross the window. */
  private readonly seen: Set<MovingTile> = new Set<MovingTile>();

  /** Ends the listener with the application. */
  private readonly listeners: AbortController = new AbortController();

  private observer: IntersectionObserver | null = null;

  private listening: boolean = false;

  /** Next frame of the loop; null while the page is still. */
  private frame: number | null = null;

  /** Place of the page and time at the last frame. */
  private last: { readonly at: number; readonly time: number } | null = null;

  private strength: number = 0;
  // #endregion

  // #region Constructor
  public constructor() {
    inject<DestroyRef>(DestroyRef).onDestroy((): void => {
      this.listeners.abort();
      this.observer?.disconnect();
      if (this.frame !== null) this.view?.cancelAnimationFrame(this.frame);
    });
  }
  // #endregion

  // #region Accessors
  private get view(): (Window & typeof globalThis) | null {
    return this.page.defaultView;
  }
  // #endregion

  // #region Methods
  /** Moves `tile`, that stands at `box` in the window, in the browser only, and returns what stops it. */
  public follow(tile: MovingTile, box: DOMRect): () => void {
    this.stand(tile, box);
    if (typeof IntersectionObserver === 'undefined' || this.opened.has(this.key(tile))) {
      // At once: the transition would show it closed first.
      tile.place.style.setProperty('--tile-time', '0s');
      tile.place.setAttribute('data-in', '');
      return (): void => undefined;
    }
    this.observer ??= new IntersectionObserver((entries: IntersectionObserverEntry[]): void =>
      entries.forEach((entry: IntersectionObserverEntry): void => this.see(entry)),
    );
    this.listen();
    this.tiles.set(tile.place, tile);
    this.observer.observe(tile.place);
    return (): void => this.leave(tile);
  }

  private leave(tile: MovingTile): void {
    this.observer?.unobserve(tile.place);
    this.tiles.delete(tile.place);
    this.seen.delete(tile);
  }

  private key({ name }: MovingTile): string {
    return `${this.page.location.pathname} ${name}`;
  }

  private see({ target, isIntersecting, boundingClientRect }: IntersectionObserverEntry): void {
    const tile: MovingTile | undefined = this.tiles.get(target);
    if (!tile) return;
    if (!isIntersecting) {
      if (!this.seen.has(tile)) return;
      this.flatten(tile);
      this.leave(tile);
      return;
    }
    const side: string = tile.place.style.getPropertyValue('--side');
    // A filter or a new width may have moved it to the other column while it was out of sight.
    this.stand(tile, boundingClientRect);
    // A transition starts from the last style that was computed: the closed frame first goes to its new side.
    if (tile.place.style.getPropertyValue('--side') !== side)
      void this.view?.getComputedStyle(tile.frame).rotate;
    tile.place.setAttribute('data-in', '');
    this.seen.add(tile);
    this.opened.add(this.key(tile));
  }

  /** Half of the window that the tile stands in. On the axis, it keeps the one that it inherits. */
  private stand({ place }: MovingTile, { left, width }: DOMRectReadOnly): void {
    const away: number = (left + width / 2) / this.page.documentElement.clientWidth - 0.5;
    if (Math.abs(away) < CENTRED) place.style.removeProperty('--side');
    else place.style.setProperty('--side', `${Math.sign(away)}`);
  }

  private listen(): void {
    const view: (Window & typeof globalThis) | null = this.view;
    if (this.listening || !view) return;
    this.listening = true;
    this.last = { at: view.scrollY, time: 0 };
    this.page.addEventListener(
      'scroll',
      (): void => {
        if (this.frame !== null) return;
        if (!this.seen.size || this.motion.less()) {
          // Where the next scroll starts from.
          this.last = { at: view.scrollY, time: 0 };
          return;
        }
        this.frame = view.requestAnimationFrame((time: number): void => this.move(view, time));
      },
      { passive: true, signal: this.listeners.signal },
    );
  }

  private move(view: Window, time: number): void {
    const at: number = view.scrollY;
    const elapsed: number = this.last?.time ? Math.max(1, time - this.last.time) : FRAME;
    const distance: number = Math.abs(at - (this.last?.at ?? at));
    const size: WindowSize = {
      width: this.page.documentElement.clientWidth,
      height: view.innerHeight,
    };
    // A jump to another part of the page is no scroll.
    const speed: number = distance > size.height ? 0 : distance / elapsed;
    this.strength = bendStrength(this.strength, speed, Math.min(elapsed, 4 * FRAME));
    if (distance === 0 && this.strength < FLAT) {
      this.strength = 0;
      this.last = { at, time: 0 };
      this.frame = null;
      this.seen.forEach((tile: MovingTile): void => this.flatten(tile));
      return;
    }
    this.last = { at, time };
    // Every measure before the first change.
    const bends: readonly (readonly [MovingTile, TileBend])[] = [...this.seen].map(
      (tile: MovingTile): readonly [MovingTile, TileBend] => [
        tile,
        bendTile(tile.place.getBoundingClientRect(), size, this.strength),
      ],
    );
    for (const [{ frame, ground }, { transform, clip }] of bends) {
      frame.style.transform = transform;
      ground.style.clipPath = clip;
    }
    this.frame = view.requestAnimationFrame((next: number): void => this.move(view, next));
  }

  /** No transform at rest: one that stays leaves the pictures blurred on a high-density screen. */
  private flatten({ frame, ground }: MovingTile): void {
    frame.style.transform = '';
    ground.style.clipPath = '';
  }
  // #endregion
}

import { DestroyRef, DOCUMENT, inject, Injectable } from '@angular/core';

/**
 * What a follower of the pointer runs, on a move and when the page moves under it: it measures, then returns what it has
 * to write, if anything. All of them measure before one writes, or each would have the page laid out again.
 */
type Follower = () => (() => void) | null;

/**
 * Service PointerPlaceService
 * @class PointerPlaceService
 *
 * @description
 * Where the pointer of the reader is in the window, for the tiles whose edge lights up as it comes near (D59). One
 * place for all of them: a tile that appears under a pointer at rest knows it, and the page listens only once. The
 * listeners are native, so a move of the pointer does not check the page. A finger is no pointer: it hides what it is on.
 */
@Injectable({ providedIn: 'root' })
export class PointerPlaceService {
  // #region Properties
  private readonly page: Document = inject<Document>(DOCUMENT);

  private readonly followers: Set<Follower> = new Set<Follower>();

  /** Ends the listeners with the application. */
  private readonly listeners: AbortController = new AbortController();

  /** Last event of the pointer; null until it moves, and once it has left the window. */
  private last: PointerEvent | null = null;

  private listening: boolean = false;
  // #endregion

  // #region Constructor
  public constructor() {
    inject<DestroyRef>(DestroyRef).onDestroy((): void => this.listeners.abort());
  }
  // #endregion

  // #region Methods
  /** Place of the pointer, in the window; null when there is none. */
  public current(): Pick<PointerEvent, 'clientX' | 'clientY'> | null {
    return this.last;
  }

  /** Runs `follower` at each move, in the browser only, and returns what stops it. */
  public follow(follower: Follower): () => void {
    this.listen();
    this.followers.add(follower);
    return (): void => void this.followers.delete(follower);
  }

  private listen(): void {
    if (this.listening) return;
    this.listening = true;
    const options: AddEventListenerOptions = { passive: true, signal: this.listeners.signal };
    const tell = (): void =>
      [...this.followers]
        .map((follower: Follower): ReturnType<Follower> => follower())
        .forEach((write: ReturnType<Follower>): void => write?.());
    this.page.addEventListener(
      'pointermove',
      (event: PointerEvent): void => {
        if (event.pointerType === 'touch') return;
        this.last = event;
        tell();
      },
      options,
    );
    this.page.documentElement.addEventListener(
      'pointerleave',
      (): void => {
        this.last = null;
        tell();
      },
      options,
    );
    // The page moves under a pointer at rest.
    this.page.addEventListener('scroll', tell, options);
    this.page.defaultView?.addEventListener('resize', tell, options);
  }
  // #endregion
}

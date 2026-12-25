import {
  afterNextRender,
  DestroyRef,
  Directive,
  effect,
  ElementRef,
  inject,
  input,
  type InputSignal,
} from '@angular/core';
import { MotionService } from '@internal/ui/lib/motion/motion.service';
import { followArrival } from '@internal/ui/lib/reveal/utils/arrival/arrival.utils';
import { STRAIGHTENED } from '@internal/ui/lib/straighten/tokens/straightened/straightened.token';

/** Part of the window that the top of the element climbs while it straightens. */
const CLIMB: number = 0.7;

/**
 * Directive StraightenDirective
 * @class StraightenDirective
 *
 * @description
 * Straightens a picture or a video as the page scrolls to it, once (D59): twisted under the window (`data-waiting`), it is
 * flat when its top has climbed 70 % of the window. It never twists again: a reader who scrolls back leaves it as far as it
 * was (`--straight`, from 0 to 1), and one who comes back to its page finds it flat. What the window already shows once the
 * application runs stays flat. Its parent is its place, which stays still and is what is measured. With less motion, nothing
 * waits and nothing moves.
 */
@Directive({ selector: '[uiStraighten]', host: { class: 'straighten' } })
export class StraightenDirective {
  // #region Properties
  /** What tells the picture from the others of its page, such as its address; null where the page does not move it. */
  public readonly uiStraighten: InputSignal<string | null> = input.required<string | null>();

  private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private straight: number = 0;

  private stop: () => void = (): void => undefined;
  // #endregion

  // #region Constructor
  public constructor() {
    const motion: MotionService = inject<MotionService>(MotionService);
    const straightened: Set<string> = inject<Set<string>>(STRAIGHTENED);
    inject<DestroyRef>(DestroyRef).onDestroy((): void => this.stop());
    afterNextRender((): void => {
      const place: HTMLElement | null = this.element.parentElement;
      const name: string | null = this.uiStraighten();
      if (!place || name === null || motion.less()) return;
      const key: string = `${place.ownerDocument.location.pathname} ${name}`;
      if (straightened.has(key)) return;
      this.stop = followArrival(
        place,
        '0px',
        (): void => this.element.setAttribute('data-waiting', ''),
        (waited: boolean): void => {
          straightened.add(key);
          if (waited) this.follow(place);
        },
      );
    });
    effect((): void => {
      if (motion.less()) this.settle();
    });
  }
  // #endregion

  // #region Methods
  private follow(place: HTMLElement): void {
    const listener: AbortController = new AbortController();
    this.stop = (): void => listener.abort();
    const climb = (): void => this.climb(place);
    const options: AddEventListenerOptions = { passive: true, signal: listener.signal };
    place.ownerDocument.addEventListener('scroll', climb, options);
    // A taller window or a turned phone shows the picture further up without a scroll.
    place.ownerDocument.defaultView?.addEventListener('resize', climb, options);
    climb();
  }

  private climb(place: HTMLElement): void {
    const height: number = place.ownerDocument.defaultView?.innerHeight ?? 0;
    const straight: number = (height - place.getBoundingClientRect().top) / (CLIMB * height);
    if (straight >= 1) {
      this.settle();
    } else if (straight > this.straight) {
      this.straight = straight;
      this.element.style.setProperty('--straight', `${straight}`);
    }
  }

  private settle(): void {
    this.stop();
    this.element.removeAttribute('data-waiting');
    this.element.style.removeProperty('--straight');
  }
  // #endregion
}

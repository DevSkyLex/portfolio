import { afterNextRender, DestroyRef, Directive, effect, ElementRef, inject } from '@angular/core';
import { MotionService } from '@internal/ui/lib/motion/motion.service';
import { followArrival } from '@internal/ui/lib/reveal/utils/arrival/arrival.utils';

/**
 * Directive RevealDirective
 * @class RevealDirective
 *
 * @description
 * Arrival of a block of the page, once. The page shows everything by default: only a block that is still under the window
 * once the application runs takes `data-waiting`, and loses it when it comes in. The utilities `rise` and `rise-line`, on
 * the host or in it, make the movement. `data-in` says that the block has arrived. With less motion, nothing waits.
 */
@Directive({ selector: '[uiReveal]' })
export class RevealDirective {
  // #region Properties
  private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private stop: () => void = (): void => undefined;
  // #endregion

  // #region Constructor
  public constructor() {
    const motion: MotionService = inject<MotionService>(MotionService);
    inject<DestroyRef>(DestroyRef).onDestroy((): void => this.stop());
    afterNextRender((): void => {
      if (motion.less()) this.arrive();
      else
        this.stop = followArrival(
          this.element,
          '0px',
          (): void => this.element.setAttribute('data-waiting', ''),
          (): void => this.arrive(),
        );
    });
    effect((): void => {
      if (motion.less() && this.element.hasAttribute('data-waiting')) this.arrive();
    });
  }
  // #endregion

  // #region Methods
  private arrive(): void {
    this.stop();
    this.element.removeAttribute('data-waiting');
    this.element.setAttribute('data-in', '');
  }
  // #endregion
}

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
import {
  measureText,
  type TextPiece,
  type TextUnit,
} from '@internal/ui/lib/text-reveal/utils/text-pieces/text-pieces.utils';

/** Movement of the pieces of a text, by the piece. */
const RISES: Readonly<
  Record<
    TextUnit,
    {
      readonly from: Keyframe;
      readonly easing: string;
      readonly duration: number;
      readonly step: number;
    }
  >
> = {
  letters: {
    from: { transform: 'translateY(110%) rotate(10deg)' },
    easing: 'cubic-bezier(0.35, 0, 0, 1)',
    duration: 650,
    step: 33,
  },
  words: {
    from: { transform: 'translateY(100%)', opacity: 0 },
    easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    duration: 1000,
    step: 10,
  },
};

/**
 * Directive TextRevealDirective
 * @class TextRevealDirective
 *
 * @description
 * A text that comes up from behind its own line when it comes into the window, letter by letter (`letters`, a title) or
 * word by word (`words`, a sentence), once. The text itself never changes: a hidden copy moves over it, each piece where the
 * browser drew it, then leaves. Its name, its search, its selection and its line breaks stay those of the page. The host
 * takes `data-rising` as long as the copy stands for it. With less motion, nothing waits and nothing moves.
 */
@Directive({
  selector: '[uiTextReveal]',
  host: { class: 'relative rise-text' },
})
export class TextRevealDirective {
  // #region Properties
  /** Piece of the text that moves on its own. */
  public readonly uiTextReveal: InputSignal<TextUnit> = input.required<TextUnit>();

  private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private copy: HTMLElement | null = null;

  private stop: () => void = (): void => undefined;
  // #endregion

  // #region Constructor
  public constructor() {
    const motion: MotionService = inject<MotionService>(MotionService);
    inject<DestroyRef>(DestroyRef).onDestroy((): void => this.settle());
    afterNextRender((): void => {
      if (motion.less()) return;
      this.stop = followArrival(
        this.element,
        '48px',
        (): void => this.element.setAttribute('data-waiting', ''),
        (waited: boolean): void => {
          if (waited) this.rise();
        },
      );
    });
    effect((): void => {
      if (motion.less()) this.settle();
    });
  }
  // #endregion

  // #region Methods
  private rise(): void {
    const pieces: readonly TextPiece[] = measureText(this.element, this.uiTextReveal());
    const { from, easing, duration, step }: (typeof RISES)[TextUnit] = RISES[this.uiTextReveal()];
    const document: Document = this.element.ownerDocument;
    const copy: HTMLElement = document.createElement('span');
    copy.setAttribute('aria-hidden', 'true');
    copy.style.cssText =
      'position:absolute;inset:0;pointer-events:none;user-select:none;-webkit-text-fill-color:currentcolor';
    const moves: Animation[] = pieces.map(
      ({ text, color, left, top, width, height }: TextPiece, index: number): Animation => {
        const mask: HTMLElement = document.createElement('span');
        // Cut above and under only: a letter may lean out of its own width.
        mask.style.cssText = `position:absolute;left:${left}px;top:${top}px;width:${width}px;height:${height}px;clip-path:inset(0 -1em);color:${color}`;
        const piece: HTMLElement = document.createElement('span');
        piece.style.cssText = `display:block;width:max-content;line-height:${height}px;white-space:pre`;
        piece.textContent = text;
        mask.append(piece);
        copy.append(mask);
        return piece.animate([from, { transform: 'none', opacity: 1 }], {
          duration,
          easing,
          delay: index * step,
          fill: 'backwards',
        });
      },
    );
    this.element.append(copy);
    this.copy = copy;
    this.stop = this.followWidth();
    this.element.setAttribute('data-rising', '');
    this.element.removeAttribute('data-waiting');
    const last: Animation | undefined = moves[moves.length - 1];
    if (last) last.onfinish = (): void => this.settle();
    else this.settle();
  }

  /** The copy keeps the lines of the width it was measured at: another one, on a phone that turns, ends it. */
  private followWidth(): () => void {
    if (typeof ResizeObserver === 'undefined') return (): void => undefined;
    const width: number = this.element.clientWidth;
    const observer: ResizeObserver = new ResizeObserver((): void => {
      if (this.element.clientWidth !== width) this.settle();
    });
    observer.observe(this.element);
    return (): void => observer.disconnect();
  }

  /** The text of the page, as if nothing had moved. */
  private settle(): void {
    this.stop();
    this.copy?.remove();
    this.copy = null;
    this.element.removeAttribute('data-waiting');
    this.element.removeAttribute('data-rising');
  }
  // #endregion
}

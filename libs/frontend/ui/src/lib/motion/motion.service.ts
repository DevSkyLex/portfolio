import {
  computed,
  DestroyRef,
  DOCUMENT,
  inject,
  Injectable,
  signal,
  type Signal,
  type WritableSignal,
} from '@angular/core';

/** Attribute of the root that stops the movements of the stylesheets; a page can carry it before its application starts. */
const ATTRIBUTE: string = 'data-motion';

/** Entrances of the page that the stylesheets play once. */
const ENTRANCES: ReadonlySet<string> = new Set<string>(['word', 'arrive']);

/**
 * Service MotionService
 * @class MotionService
 *
 * @description
 * Says whether the reader wants less motion: the device asks for it (`prefers-reduced-motion`), or the reader did on the
 * site (`ask`), which `data-motion="less"` on the root tells the stylesheets. What moves by script reads `less`, and
 * what goes on moving follows it, since the answer can change while the page is open.
 */
@Injectable({ providedIn: 'root' })
export class MotionService {
  // #region Properties
  private readonly root: HTMLElement = inject<Document>(DOCUMENT).documentElement;

  private readonly media: MediaQueryList | null =
    this.root.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null;

  private readonly reduced: WritableSignal<boolean> = signal<boolean>(this.media?.matches ?? false);

  private readonly asked: WritableSignal<boolean> = signal<boolean>(
    this.root.getAttribute(ATTRIBUTE) === 'less',
  );

  /** Whether the device asks for less motion, whatever the reader chose on the site. */
  public readonly device: Signal<boolean> = this.reduced.asReadonly();

  /** Whether nothing may move by itself, nor slide or grow. */
  public readonly less: Signal<boolean> = computed<boolean>(
    (): boolean => this.device() || this.asked(),
  );
  // #endregion

  // #region Constructor
  public constructor() {
    const follow = ({ matches }: MediaQueryListEvent): void => {
      this.reduced.set(matches);
      if (!matches) this.settle();
    };
    this.media?.addEventListener?.('change', follow);
    inject<DestroyRef>(DestroyRef).onDestroy((): void =>
      this.media?.removeEventListener?.('change', follow),
    );
  }
  // #endregion

  // #region Methods
  /**
   * Method ask
   * @method ask
   *
   * @description
   * Follows the choice of the reader on the site. It only takes motion away: a device that asks for less keeps it.
   *
   * @param {boolean} less - Whether the reader wants less motion than the device asks for.
   */
  public ask(less: boolean): void {
    // At the start of the application nothing changes, and the first screen is still coming in.
    const back: boolean = this.asked() && !less;
    this.asked.set(less);
    if (less) this.root.setAttribute(ATTRIBUTE, 'less');
    else this.root.removeAttribute(ATTRIBUTE);
    if (back) this.settle();
  }

  /** Once the motion is back, the browser would play again the entrances of what the reader already sees. */
  private settle(): void {
    for (const animation of this.root.ownerDocument.getAnimations?.() ?? []) {
      if (ENTRANCES.has((animation as CSSAnimation).animationName)) animation.finish();
    }
  }
  // #endregion
}

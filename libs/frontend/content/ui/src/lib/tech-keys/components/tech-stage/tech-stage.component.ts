import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  type ElementRef,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
  type InputSignal,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucidePause, lucidePlay } from '@ng-icons/lucide';
import { ButtonDirective } from '@vfortin/ui';
import type { PadKey } from '@internal/content-web-ui/lib/tech-keys/models/pad-key/pad-key.interface';
import type { PadPlace } from '@internal/content-web-ui/lib/tech-keys/models/pad-place/pad-place.interface';
import type { PadView } from '@internal/content-web-ui/lib/tech-keys/models/pad-view/pad-view.interface';
import type { KeyPad } from '@internal/content-web-ui/lib/tech-keys/pad/key-pad';
import { padKeys } from '@internal/content-web-ui/lib/tech-keys/utils/pad-keys/pad-keys.utils';
import { techLight } from '@internal/content-web-ui/lib/tech-keys/utils/tech-hues/tech-hues.utils';
import { TechIconComponent } from '@internal/content-web-ui/lib/tech/components/tech-icon/tech-icon.component';
import { techKey } from '@internal/content-web-ui/lib/tech/utils/tech-key/tech-key.utils';

/** Under this width of the stage the words stand above the pad. */
const NARROW: number = 768;

/** Words and controls: over them the pointer reads or acts, it does not press the keys behind. */
const WORDS: string = 'a, button, h1, p, li';

/** Drawing of each logo, by technology. */
type Logos = Record<string, string | undefined>;

/** How long a tap holds its key, in milliseconds. */
const TAP: number = 1400;

/**
 * Component TechStageComponent
 * @class TechStageComponent
 *
 * @description
 * First screen of the home page (D59): a dark room in both themes, lit from below, where the words it is
 * given stand beside a pad of large keys that rises behind the edge of the page. Each key carries the logo
 * of a technology; the one that goes down lights up, and the room takes its colour.
 *
 * The leading technologies light up in turn while the pad is on screen, until the reader stops them (WCAG
 * 2.2.2); nothing moves for a reader who asked for less motion. The pad is a WebGL drawing loaded after the
 * page: without it, the words and the light stay. It is decorative, the words name the technologies.
 */
@Component({
  selector: 'content-tech-stage',
  imports: [ButtonDirective, NgIcon, TechIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tech-stage.component.html',
  /*
   * Tailwind has no class for a registered property, that lets the light slide from a colour to another, nor for the
   * height of the room, the grain, the edge and the light at the foot of the pad.
   */
  styles: `
    @property --light {
      syntax: '<color>';
      inherits: true;
      initial-value: #e9eaec;
    }
    .room {
      --room: calc(max(100svh, 720px) - 76px - var(--next));
      --next: 104px;
      --power: 0.8;
      --border-control: color-mix(in srgb, var(--ink) 20%, transparent);
    }
    :host-context([data-theme='light']) .room {
      --next: 116px;
    }

    .lights {
      left: 61%;
      opacity: var(--power);
    }
    /* Grain over the lit part only: near black, a bare gradient shows its steps. */
    .walls::after {
      content: '';
      position: absolute;
      inset: 0;
      opacity: 0.07;
      background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='192' height='192'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 1.6 0 0 0 -.35'/%3E%3C/filter%3E%3Crect width='192' height='192' filter='url(%23n)'/%3E%3C/svg%3E");
      mask-image: radial-gradient(64% 96% at 61% 100%, black 62%, transparent);
    }
    .edge {
      background: linear-gradient(
        90deg,
        transparent,
        rgb(255 255 255 / 0.1) 12%,
        color-mix(in srgb, var(--light) calc(100% * var(--power)), transparent) 61%,
        rgb(255 255 255 / 0.1) 96%,
        transparent
      );
    }
    .pool {
      background: radial-gradient(
        closest-side,
        color-mix(in srgb, var(--light) 62%, transparent),
        color-mix(in srgb, var(--light) 30%, transparent) 26%,
        color-mix(in srgb, var(--light) 10%, transparent) 55%,
        transparent
      );
    }

    /* The title takes the whole width: the pad stands under it. */
    @container stage (768px <= width < 1000px) {
      .room {
        --room: calc(max(100svh, 900px) - 76px - var(--next));
        --next: 96px;
      }
    }
    /* The words first, whole; then the pad, that rises from the edge of the page. */
    @container stage (width < 768px) {
      .room {
        --room: calc(100svh - 64px - var(--next));
        --next: 84px;
      }
      :host-context([data-theme='light']) .room {
        --next: 92px;
      }
      .lights {
        left: 50%;
      }
      .pad {
        mask-image: linear-gradient(transparent, black 110px);
      }
    }

    @media (prefers-reduced-motion: no-preference) {
      :host {
        transition: --light 900ms cubic-bezier(0.22, 1, 0.36, 1);
      }
      .pad {
        transition: opacity 700ms ease;
      }
    }
  `,
  host: {
    class: 'block @container/stage text-fg',
    'data-theme': 'dark',
    '[style.--light]': 'light()',
  },
})
export class TechStageComponent {
  // #region Properties
  /** Technologies that light up in turn; the words of the stage name them. */
  public readonly leading: InputSignal<readonly string[]> = input.required<readonly string[]>();

  /** Technologies engraved around them. */
  public readonly others: InputSignal<readonly string[]> = input<readonly string[]>([]);

  /** Catalogue key of the technology that is lit. */
  public readonly lit: WritableSignal<string | null> = linkedSignal<string | null>(
    (): string | null =>
      this.keys().find((key: PadKey): boolean => key.tech === techKey(this.leading()[0] ?? ''))
        ?.tech ?? null,
  );

  protected readonly keys: Signal<readonly PadKey[]> = computed<readonly PadKey[]>(
    (): readonly PadKey[] => padKeys(this.leading(), this.others()),
  );

  protected readonly light: Signal<string> = computed<string>((): string =>
    techLight(this.lit() ?? ''),
  );

  /** Whether the pad is on the page. */
  protected readonly drawn: WritableSignal<boolean> = signal<boolean>(false);

  /** Whether the reader asked for less motion: the pad is a picture that answers. */
  protected readonly still: WritableSignal<boolean> = signal<boolean>(false);

  protected readonly paused: WritableSignal<boolean> = signal<boolean>(false);

  /** Whether the pointer is on an engraved key. */
  protected readonly over: WritableSignal<boolean> = signal<boolean>(false);

  protected readonly place: WritableSignal<PadPlace> = signal<PadPlace>({ foot: 0, unit: 0 });

  protected readonly control: Signal<{ readonly icon: string; readonly label: string }> = computed(
    (): { icon: string; label: string } =>
      this.paused()
        ? { icon: lucidePlay, label: $localize`:@@hero.play:Lire l’animation` }
        : { icon: lucidePause, label: $localize`:@@hero.pause:Mettre l’animation en pause` },
  );

  private readonly room: Signal<ElementRef<HTMLElement>> =
    viewChild.required<ElementRef<HTMLElement>>('room');

  private readonly words: Signal<ElementRef<HTMLElement>> =
    viewChild.required<ElementRef<HTMLElement>>('words');

  private readonly view: Signal<ElementRef<HTMLElement>> =
    viewChild.required<ElementRef<HTMLElement>>('view');

  private readonly logos: Signal<ElementRef<HTMLElement>> =
    viewChild.required<ElementRef<HTMLElement>>('logos');

  private readonly canvas: Signal<ElementRef<HTMLCanvasElement>> =
    viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  private readonly pad: WritableSignal<KeyPad | null> = signal<KeyPad | null>(null);

  private readonly destroyed: DestroyRef = inject<DestroyRef>(DestroyRef);

  /** Ends every listener of the page with the component. */
  private readonly listeners: AbortController = new AbortController();
  // #endregion

  // #region Constructor
  public constructor() {
    this.destroyed.onDestroy((): void => this.listeners.abort());
    effect((): void => this.pad()?.play(!this.paused()));
    afterNextRender((): void => {
      const less: MediaQueryList | undefined = globalThis.matchMedia?.(
        '(prefers-reduced-motion: reduce)',
      );
      this.still.set(less?.matches ?? false);
      // Asked for while the page is open, it stops the pad where it is.
      less?.addEventListener(
        'change',
        ({ matches }: MediaQueryListEvent): void => {
          if (matches) this.paused.set(true);
        },
        { signal: this.listeners.signal },
      );
      void this.draw();
    });
  }
  // #endregion

  // #region Methods
  protected toggle(): void {
    this.paused.update((paused: boolean): boolean => !paused);
  }

  /** Loads the drawing once the page is shown, and gives it its keys, its room and the pointer. */
  private async draw(): Promise<void> {
    if (typeof WebGL2RenderingContext === 'undefined') return;
    const [engine, logos] = await Promise.all([
      // Without the drawing the words and the light stay.
      import('@internal/content-web-ui/lib/tech-keys/pad/key-pad').catch((): null => null),
      this.engravings(),
    ]);
    if (!engine || this.destroyed.destroyed) return;
    const pad: KeyPad | null = engine.KeyPad.create(this.canvas().nativeElement, this.keys(), {
      logos,
      still: this.still(),
      lit: (tech: string): void => this.lit.set(tech),
    });
    if (!pad) return;
    this.destroyed.onDestroy((): void => pad.destroy());
    this.place.set(pad.place(this.measure()));
    this.pad.set(pad);
    if (!(await pad.ready)) return;
    this.watch(pad);
    this.listen(pad);
    this.drawn.set(true);
  }

  /** Logos of the keys, once their icons are in the page: at once in a page of the server, soon in the others. */
  private engravings(): Promise<Logos> {
    const icons: HTMLElement[] = [
      ...this.logos().nativeElement.querySelectorAll<HTMLElement>('[data-tech]'),
    ];
    const read = (): Logos | null => {
      const drawings: (SVGElement | null)[] = icons.map((icon: HTMLElement): SVGElement | null =>
        icon.querySelector('svg'),
      );
      return drawings.includes(null)
        ? null
        : Object.fromEntries(
            icons.map((icon: HTMLElement, index: number): [string, string | undefined] => [
              icon.dataset['tech'] ?? '',
              drawings[index]?.outerHTML,
            ]),
          );
    };
    const present: Logos | null = read();
    if (present) return Promise.resolve(present);
    return new Promise<Logos>((resolve: (logos: Logos) => void): void => {
      const watch: MutationObserver = new MutationObserver((): void => {
        const drawings: Logos | null = read();
        if (!drawings) return;
        watch.disconnect();
        resolve(drawings);
      });
      watch.observe(this.logos().nativeElement, { childList: true, subtree: true });
      this.destroyed.onDestroy((): void => watch.disconnect());
    });
  }

  /** Room of the pad and boxes of the words it must leave alone. */
  private measure(): PadView {
    const view: DOMRect = this.view().nativeElement.getBoundingClientRect();
    const boxes: DOMRect[] = [
      ...this.words().nativeElement.querySelectorAll<HTMLElement>('h1 > *, p, li, a'),
    ].map((word: HTMLElement): DOMRect => word.getBoundingClientRect());
    return {
      width: view.width,
      height: view.height,
      narrow: this.room().nativeElement.clientWidth < NARROW,
      words: boxes.map(({ right, bottom }: DOMRect): { right: number; bottom: number } => ({
        right: right - view.left,
        bottom: bottom - view.top,
      })),
    };
  }

  /** Follows the size of the room and of the words, and stops the drawing while it is off screen. */
  private watch(pad: KeyPad): void {
    const view: HTMLElement = this.view().nativeElement;
    const place = (): void => this.place.set(pad.place(this.measure()));
    const resize: ResizeObserver = new ResizeObserver(place);
    // The words change their size when their font arrives after the pad.
    for (const box of [view, ...this.words().nativeElement.children]) resize.observe(box);
    this.sharpen(place);
    const see: IntersectionObserver = new IntersectionObserver(
      (entries: IntersectionObserverEntry[]): void =>
        pad.show(entries.at(-1)?.isIntersecting ?? false),
    );
    see.observe(view);
    this.destroyed.onDestroy((): void => {
      resize.disconnect();
      see.disconnect();
    });
  }

  /** Draws again at each new pixel density: a window that goes to another screen can keep its size. */
  private sharpen(place: () => void): void {
    globalThis.matchMedia?.(`(resolution: ${devicePixelRatio}dppx)`).addEventListener(
      'change',
      (): void => {
        place();
        this.sharpen(place);
      },
      { once: true, signal: this.listeners.signal },
    );
  }

  /**
   * Gives the pointer to the pad: a key goes down under it, or under the name of its technology. The listeners
   * stay out of the template: a move of the pointer must not check the page.
   */
  private listen(pad: KeyPad): void {
    const room: HTMLElement = this.room().nativeElement;
    const options: AddEventListenerOptions = { passive: true, signal: this.listeners.signal };
    let held: string | null = null;
    let tap: ReturnType<typeof setTimeout> | undefined;
    const word = (event: PointerEvent): HTMLElement | null =>
      event.target instanceof Element ? event.target.closest<HTMLElement>(WORDS) : null;
    const under = (event: PointerEvent): string | null => {
      const on: HTMLElement | null = word(event);
      if (!on) return pad.at(event.clientX, event.clientY);
      const named: string | undefined = on.closest<HTMLElement>('[data-tech]')?.dataset['tech'];
      return named === undefined ? null : techKey(named);
    };
    const hold = (tech: string | null): void => {
      if (tech === held) return;
      held = tech;
      pad.press(tech);
    };
    const strike = (event: PointerEvent): void => {
      const tech: string | null = under(event);
      if (tech === null) return;
      held = tech;
      pad.press(tech, true);
    };
    room.addEventListener(
      'pointermove',
      (event: PointerEvent): void => {
        if (event.pointerType === 'touch') return;
        const { left, top, width, height }: DOMRect = room.getBoundingClientRect();
        pad.lean((event.clientX - left) / width - 0.5, (event.clientY - top) / height - 0.5);
        const tech: string | null = under(event);
        this.over.set(tech !== null && !word(event));
        hold(tech);
      },
      options,
    );
    room.addEventListener(
      'pointerdown',
      (event: PointerEvent): void => {
        if (event.pointerType !== 'touch') strike(event);
      },
      options,
    );
    // A finger that scrolls the page never comes up on it: the browser cancels its pointer.
    room.addEventListener(
      'pointerup',
      (event: PointerEvent): void => {
        if (event.pointerType !== 'touch') return;
        strike(event);
        clearTimeout(tap);
        tap = setTimeout((): void => hold(null), TAP);
      },
      options,
    );
    room.addEventListener(
      'pointerleave',
      (event: PointerEvent): void => {
        if (event.pointerType === 'touch') return;
        pad.lean(0, 0);
        this.over.set(false);
        hold(null);
      },
      options,
    );
    this.destroyed.onDestroy((): void => clearTimeout(tap));
  }
  // #endregion
}

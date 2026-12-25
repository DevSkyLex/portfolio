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
  model,
  signal,
  viewChild,
  type InputSignal,
  type ModelSignal,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { MotionService } from '@vfortin/ui';
import type { PadKey } from '@internal/content-web-ui/lib/tech-keys/models/pad-key/pad-key.interface';
import type { PadPlace } from '@internal/content-web-ui/lib/tech-keys/models/pad-place/pad-place.interface';
import type { PadView } from '@internal/content-web-ui/lib/tech-keys/models/pad-view/pad-view.interface';
import type { KeyPad } from '@internal/content-web-ui/lib/tech-keys/pad/key-pad';
import { padKeys } from '@internal/content-web-ui/lib/tech-keys/utils/pad-keys/pad-keys.utils';
import { techLight } from '@internal/content-web-ui/lib/tech-keys/utils/tech-hues/tech-hues.utils';
import { TechIconComponent } from '@internal/content-web-ui/lib/tech/components/tech-icon/tech-icon.component';
import { hasTechLogo } from '@internal/content-web-ui/lib/tech/utils/has-tech-logo/has-tech-logo.utils';
import { techKey } from '@internal/content-web-ui/lib/tech/utils/tech-key/tech-key.utils';

/** Under this width of the stage, in rem like the breakpoints of the page, the words stand above the pad. */
const NARROW: number = 48;

/** Words and controls: over them the pointer reads or acts, it does not press the keys behind. */
const WORDS: string = 'a, button, h1, p, li';

/** Drawing of each logo, by technology. */
type Logos = Record<string, string | undefined>;

/**
 * Component TechStageComponent
 * @class TechStageComponent
 *
 * @description
 * First screen of the home page (D59): a dark room in both themes, lit from below, where the words it is
 * given stand beside a pad of large keys that rises behind the edge of the page. Each key carries the logo
 * of a technology. One is down (`kept`), lit, and the room has its colour; a click, a tap or the button of a name puts
 * another one down in its place. The same one again lets it come back up: the main technologies then light up in turn,
 * until the reader leaves one down.
 *
 * The pad moves while it is on screen, its camera at least; for a reader who wants less motion, on the device or on the
 * site (`MotionService`, WCAG 2.2.2), it is a picture that answers. The pad is a WebGL drawing loaded after the page: without
 * it, the words and the light stay. It is decorative, the words name the technologies.
 *
 * `[contentTechStageFoot]` stands at the foot of the room, or of a window that is shorter, on its axis.
 */
@Component({
  selector: 'content-tech-stage',
  imports: [TechIconComponent],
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
      /* The window under the header (4.75 rem, 4 rem on a phone), whose bars do not resize it as they fold. */
      --room: max(100svh - 4.75rem - var(--margin), 33.75rem);
      --margin: 0px;
      --power: 0.8;
      --border-control: color-mix(in srgb, var(--ink) 20%, transparent);
    }
    /* The reader asked for more contrast (D60). */
    :host-context([data-contrast='more']) .room {
      --border-control: var(--border);
    }
    /* The screen keeps the same margin under it as on its sides. */
    :host-context([data-theme='light']) .room {
      --margin: 12px;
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
      background: var(--grain);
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
    @container stage (48rem <= width < 62.5rem) {
      .room {
        --room: max(100svh - 4.75rem - var(--margin), 45.5rem);
      }
    }
    /* The words first, whole; then the pad, that rises from the edge of the page. */
    @container stage (width < 48rem) {
      .room {
        --room: calc(100svh - 4rem - var(--margin));
      }
      :host-context([data-theme='light']) .room {
        --margin: 8px;
      }
      .lights {
        left: 50%;
      }
      .pad {
        mask-image: linear-gradient(transparent, black 110px);
      }
    }

    /* The words alone, without the room of a window. */
    @media print {
      .room {
        --room: 0px;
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
  /** Main technologies: their logos are the brightest, and the words of the stage name them. */
  public readonly leading: InputSignal<readonly string[]> = input.required<readonly string[]>();

  /** Technologies printed around them. */
  public readonly others: InputSignal<readonly string[]> = input<readonly string[]>([]);

  /** Catalogue key of the technology whose key is left down; null lets the pad play. */
  public readonly kept: ModelSignal<string | null> = model<string | null>(null);

  /** Catalogue key of the technology that is lit. */
  public readonly lit: Signal<string | null> = computed<string | null>(
    (): string | null => this.kept() ?? this.played(),
  );

  /** The same once the pad is there to put its key down; null without the drawing. */
  public readonly down: Signal<string | null> = computed<string | null>((): string | null =>
    this.drawn() ? this.lit() : null,
  );

  protected readonly keys: Signal<readonly PadKey[]> = computed<readonly PadKey[]>(
    (): readonly PadKey[] => padKeys(this.leading(), this.others()),
  );

  protected readonly light: Signal<string> = computed<string>((): string =>
    techLight(this.lit() ?? ''),
  );

  /** Whether the pad is on the page. */
  protected readonly drawn: WritableSignal<boolean> = signal<boolean>(false);

  /** Whether the pointer is on a printed key. */
  protected readonly over: WritableSignal<boolean> = signal<boolean>(false);

  protected readonly place: WritableSignal<PadPlace> = signal<PadPlace>({ foot: 0, unit: 0 });

  /** Technology that the pad lit last, by itself or under the pointer; the one it starts with before. */
  private readonly played: WritableSignal<string | null> = linkedSignal<string | null>(
    (): string | null => this.leading().map(techKey).find(hasTechLogo) ?? null,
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

  private readonly motion: MotionService = inject<MotionService>(MotionService);

  private readonly destroyed: DestroyRef = inject<DestroyRef>(DestroyRef);

  /** Ends every listener of the page with the component. */
  private readonly listeners: AbortController = new AbortController();
  // #endregion

  // #region Constructor
  public constructor() {
    this.destroyed.onDestroy((): void => this.listeners.abort());
    effect((): void => this.pad()?.play(!this.motion.less()));
    effect((): void => this.pad()?.keep(this.kept()));
    afterNextRender((): void => {
      this.listen();
      void this.draw();
    });
  }
  // #endregion

  // #region Methods
  /** Loads the drawing once the page is shown, and gives it its keys, its room and the pointer. */
  private async draw(): Promise<void> {
    if (typeof WebGL2RenderingContext === 'undefined') return;
    const [engine, logos] = await Promise.all([
      // Without the drawing the words and the light stay.
      import('@internal/content-web-ui/lib/tech-keys/pad/key-pad').catch((): null => null),
      this.drawings(),
    ]);
    if (!engine || this.destroyed.destroyed) return;
    const pad: KeyPad | null = engine.KeyPad.create(this.canvas().nativeElement, this.keys(), {
      logos,
      still: this.motion.less(),
      lit: (tech: string): void => this.played.set(tech),
    });
    if (!pad) return;
    this.destroyed.onDestroy((): void => pad.destroy());
    this.place.set(pad.place(this.measure()));
    this.pad.set(pad);
    if (!(await pad.ready)) return;
    this.watch(pad);
    this.drawn.set(true);
  }

  /** Logos of the keys, once their icons are in the page: at once in a page of the server, soon in the others. */
  private drawings(): Promise<Logos> {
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
    const room: HTMLElement = this.room().nativeElement;
    const rem: number =
      Number.parseFloat(getComputedStyle(room.ownerDocument.documentElement).fontSize) || 16;
    const boxes: DOMRect[] = [
      ...this.words().nativeElement.querySelectorAll<HTMLElement>('h1 > *, p, li, a'),
    ].map((word: HTMLElement): DOMRect => word.getBoundingClientRect());
    return {
      width: view.width,
      height: view.height,
      narrow: room.clientWidth < NARROW * rem,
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
   * Gives the pointer to the pad: a key goes down under it, or under the name of its technology, and stays down
   * after a click, until the next one. The listeners stay out of the template: a move of the pointer must not check the page.
   */
  private listen(): void {
    const room: HTMLElement = this.room().nativeElement;
    const options: AddEventListenerOptions = { passive: true, signal: this.listeners.signal };
    /** Key that the pointer holds, and whether it was last pushed on a key of the drawing. */
    let held: string | null = null;
    let aimed: boolean = false;
    const pad = (): KeyPad | null => (this.drawn() ? this.pad() : null);
    const word = (event: MouseEvent): HTMLElement | null =>
      event.target instanceof Element ? event.target.closest<HTMLElement>(WORDS) : null;
    const under = (event: MouseEvent): string | null => {
      const on: HTMLElement | null = word(event);
      if (!on) return pad()?.at(event.clientX, event.clientY) ?? null;
      const named: string = techKey(on.closest<HTMLElement>('[data-tech]')?.dataset['tech'] ?? '');
      // A technology without a logo has no key.
      return this.keys().some(({ tech }: PadKey): boolean => tech === named) ? named : null;
    };
    const hold = (tech: string | null): void => {
      const drawn: KeyPad | null = pad();
      if (!drawn || tech === held) return;
      held = tech;
      drawn.press(tech);
    };
    room.addEventListener(
      'pointerdown',
      (event: PointerEvent): void => void (aimed = !word(event) && under(event) !== null),
      options,
    );
    room.addEventListener(
      'pointermove',
      (event: PointerEvent): void => {
        if (event.pointerType === 'touch') return;
        const { left, top, width, height }: DOMRect = room.getBoundingClientRect();
        pad()?.lean((event.clientX - left) / width - 0.5, (event.clientY - top) / height - 0.5);
        const tech: string | null = under(event);
        this.over.set(tech !== null && !word(event));
        hold(tech);
      },
      options,
    );
    // A click also comes from a tap, not from a finger that scrolls, and from the keyboard on the button of a name. A
    // selection of the words that ends on a key of the drawing gives one too: it is not for the key.
    room.addEventListener(
      'click',
      (event: MouseEvent): void => {
        const tech: string | null = under(event);
        if (tech === null || (!aimed && !word(event))) return;
        pad()?.press(tech, true);
        held = tech;
        // Let go, it stays the lit one until the pad says another.
        this.played.set(tech);
        this.kept.update((kept: string | null): string | null => (kept === tech ? null : tech));
      },
      options,
    );
    room.addEventListener(
      'pointerleave',
      (event: PointerEvent): void => {
        if (event.pointerType === 'touch') return;
        pad()?.lean(0, 0);
        this.over.set(false);
        hold(null);
      },
      options,
    );
  }
  // #endregion
}

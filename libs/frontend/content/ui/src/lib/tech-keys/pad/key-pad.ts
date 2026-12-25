import type { PadKey } from '@internal/content-web-ui/lib/tech-keys/models/pad-key/pad-key.interface';
import type { PadPlace } from '@internal/content-web-ui/lib/tech-keys/models/pad-place/pad-place.interface';
import type { PadView } from '@internal/content-web-ui/lib/tech-keys/models/pad-view/pad-view.interface';
import { CAMERA, PadCamera } from '@internal/content-web-ui/lib/tech-keys/pad/pad-camera';
import { readCard, type PadCard } from '@internal/content-web-ui/lib/tech-keys/pad/pad-card';
import { sharpenPen } from '@internal/content-web-ui/lib/tech-keys/pad/pad-legends';
import { keyUnder } from '@internal/content-web-ui/lib/tech-keys/pad/pad-pick';
import {
  padPlacement,
  SWAY,
  type PadPlacement,
} from '@internal/content-web-ui/lib/tech-keys/pad/pad-placement';
import { PadQuality } from '@internal/content-web-ui/lib/tech-keys/pad/pad-quality';
import { PadRenderer } from '@internal/content-web-ui/lib/tech-keys/pad/pad-renderer';
import { PadScene, type KeyState } from '@internal/content-web-ui/lib/tech-keys/pad/pad-scene';
import { padGrid, type PadGrid } from '@internal/content-web-ui/lib/tech-keys/pad/pad-shape';

/** Milliseconds of each slice of the preparation, and between two of them. */
const SLICE: number = 5;
const BETWEEN: number = 4;

/** Longest time a frame moves the pad, in seconds: after a break it goes on, it does not jump. */
const LONGEST_STEP: number = 0.05;

/** The same for a slow machine, that shows a press in a few pictures. */
const LONGEST_SPARSE_STEP: number = 0.25;

/** Seconds a technology stays lit in the sequence, and the pause that the reader leaves behind. */
const TURN: number = 2.7;
const AFTER_READER: number = 1.6;

/** Pixels of the drawing for a CSS pixel, and pixels of the whole drawing: more would not be seen. */
const DENSITY: { readonly least: number; readonly most: number } = { least: 1.5, most: 2 };
const MOST_PIXELS: number = 2.6e6;

/** Seconds the camera takes to follow the pointer. */
const LEAN_TIME: number = 0.6;

/** Longest time a frame counts for the sequence, in seconds. */
const LONGEST_WAIT: number = 1;

/** Seconds between two pictures of a slow machine at rest, timed to know whether it was only busy. */
const NEXT_TRY: number = 1;

/** How much larger a picture must be to be timed again. */
const LARGER: number = 1.2;

/** Lean of the camera that is no longer seen, from 0 to 0.5. */
const STEADY: number = 2e-3;

/** Name of the event that takes the context, and of the one that gives it back. */
const LOST: string = 'webglcontextlost';
const RESTORED: string = 'webglcontextrestored';

/**
 * Interface KeyPadOptions
 * @interface KeyPadOptions
 *
 * @description
 * What the pad needs from its owner.
 */
export interface KeyPadOptions {
  // #region Properties
  /** SVG markup (24x24 viewBox, currentColor) of each technology, by catalogue key; a key without one stays blank. */
  readonly logos: Readonly<Record<string, string | undefined>>;

  /** Starts with still pictures (`play`). */
  readonly still: boolean;

  /** Called when another technology lights up (by itself or by the reader). */
  readonly lit: (tech: string) => void;
  // #endregion
}

/**
 * Class KeyPad
 * @class KeyPad
 *
 * @description
 * A pad of matte black keys, each printed with the logo of a technology and lit from below, drawn with
 * WebGL2 in a canvas (D59). It owns nothing but this canvas: its owner tells it its room, whether it is seen,
 * and what the pointer does.
 *
 * While the reader leaves no key down, the main technologies light up in turn; the camera sways by itself. Told not to
 * play, it only draws still pictures. A picture is drawn only when something moved: hidden or still, the pad costs nothing.
 */
export class KeyPad {
  // #region Properties
  /**
   * Resolves true once the first picture is on the canvas, that needs a place and to be on screen; false when
   * the programs fail or the pad is destroyed before.
   */
  public readonly ready: Promise<boolean>;

  private settleReady: (drawn: boolean) => void = (): void => undefined;

  private readonly grid: PadGrid;

  private readonly scene: PadScene;

  /** Keys the pad plays, in reading order: from the back row to the front one, and from the left. */
  private readonly sequence: readonly KeyState[];

  private readonly camera: PadCamera = new PadCamera();

  private readonly quality: PadQuality = new PadQuality();

  private readonly listeners: AbortController = new AbortController();

  /** Null before it is made, and while the context is lost. */
  private renderer: PadRenderer | null = null;

  /** Whether the renderer can draw. */
  private live: boolean = false;

  /** Whether the first technology was announced: a context given back does not announce it again. */
  private begun: boolean = false;

  private destroyed: boolean = false;

  /** False for a reader who wants less motion: still pictures only. */
  private playing: boolean;

  private visible: boolean = true;

  private placement: PadPlacement | null = null;

  /** Key the reader holds. */
  private hand: KeyState | null = null;

  /** Key the reader left down. */
  private kept: KeyState | null = null;

  /** Whether something moved since the last picture, or its canvas changed. */
  private moving: boolean = true;

  /** Seconds before the next turn of the sequence, and the last turn. */
  private wait: number = 0;

  private turn: number = -1;

  /** Seconds the camera has been moving by itself. */
  private drift: number = 0;

  /** Lean asked for, and lean reached. */
  private readonly lead: Float64Array = new Float64Array(2);

  private readonly leaned: Float64Array = new Float64Array(2);

  /** Moment of the last frame, 0 after a break. */
  private last: number = 0;

  private frame: number = 0;

  private timer: ReturnType<typeof setTimeout> | undefined;

  /** Picture that is being timed, and since when. */
  private mark: WebGLSync | null = null;

  private marked: number = 0;

  private poll: ReturnType<typeof setTimeout> | undefined;

  private preparing: ReturnType<typeof setTimeout> | undefined;
  // #endregion

  // #region Constructor
  private constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly gl: WebGL2RenderingContext,
    keys: readonly PadKey[],
    private readonly options: KeyPadOptions,
  ) {
    this.ready = new Promise<boolean>((resolve: (drawn: boolean) => void): void => {
      this.settleReady = resolve;
    });
    this.playing = !options.still;
    this.grid = padGrid(keys);
    this.scene = new PadScene(keys);
    this.sequence = this.scene.keys
      .filter(({ leading, tech }: KeyState): boolean => leading && tech !== null)
      .sort((a: KeyState, b: KeyState): number => b.row - a.row || a.column - b.column);
    const { signal }: AbortController = this.listeners;
    canvas.addEventListener(LOST, (event: Event): void => this.lose(event), { signal });
    canvas.addEventListener(RESTORED, (): void => this.build(), { signal });
    this.build();
  }

  /**
   * Method create
   *
   * @description
   * Makes a pad in a canvas. Its programs and its logos are prepared in the background.
   *
   * @param {HTMLCanvasElement} canvas - Canvas that the pad sizes and places itself.
   * @param {readonly PadKey[]} keys - Keys of the pad, in any order and any number of rows and columns. The
   *   leading ones light up in reading order, from the back row.
   * @param {KeyPadOptions} options - Logos, and what happens with them.
   *
   * @returns {KeyPad | null} Null when the browser cannot draw it (no WebGL2). Never throws.
   */
  public static create(
    canvas: HTMLCanvasElement,
    keys: readonly PadKey[],
    options: KeyPadOptions,
  ): KeyPad | null {
    try {
      const gl: WebGL2RenderingContext | null = canvas.getContext('webgl2', {
        alpha: true,
        antialias: false,
        depth: false,
        powerPreference: 'high-performance',
      });
      return gl && !gl.isContextLost() ? new KeyPad(canvas, gl, keys, options) : null;
    } catch {
      return null;
    }
  }
  // #endregion

  // #region Methods
  /**
   * Method place
   *
   * @description
   * Lays the pad out in its room: sets the size of the canvas (style and buffer) and its place (style left and
   * top), and draws again.
   *
   * @param {PadView} view - The room and the words in it.
   *
   * @returns {PadPlace} Where the pad stands, for the light around it.
   */
  public place(view: PadView): PadPlace {
    const placement: PadPlacement = padPlacement(view, this.grid);
    if (this.destroyed || view.width <= 0 || view.height <= 0) return footOf(placement);
    this.placement = placement;
    const { style }: HTMLCanvasElement = this.canvas;
    style.left = `${placement.left}px`;
    style.top = `${placement.top}px`;
    style.width = `${placement.width}px`;
    style.height = `${placement.height}px`;
    this.aim();
    this.resize();
    if (this.live) this.redraw();
    return footOf(placement);
  }

  /**
   * Method play
   *
   * @description
   * Whether the pad moves. Otherwise it is a picture: nothing plays, the camera stands where it is, and a press shows its
   * result at once.
   *
   * @param {boolean} playing - At the start, what its options say (`still`).
   */
  public play(playing: boolean): void {
    if (playing === this.playing || this.destroyed) return;
    this.playing = playing;
    if (!playing) this.stop();
    this.redraw();
  }

  /**
   * Method show
   *
   * @description
   * Whether the pad is on screen: hidden, nothing is drawn.
   *
   * @param {boolean} visible - True at the start.
   */
  public show(visible: boolean): void {
    if (visible === this.visible) return;
    this.visible = visible;
    if (visible) this.redraw();
    else this.stop();
  }

  /**
   * Method at
   *
   * @description
   * Technology of the key under a point of the window.
   *
   * @param {number} clientX - From the left of the window.
   * @param {number} clientY - From its top.
   *
   * @returns {string | null} Null on a blank key and outside every key.
   */
  public at(clientX: number, clientY: number): string | null {
    if (!this.placement || this.destroyed) return null;
    const { left, top, right, bottom }: DOMRect = this.canvas.getBoundingClientRect();
    if (clientX < left || clientX > right || clientY < top || clientY > bottom) return null;
    this.camera.cast(clientX - left, clientY - top);
    return keyUnder(this.scene.keys, this.camera.position, this.camera.direction)?.tech ?? null;
  }

  /**
   * Method press
   *
   * @description
   * Holds down the key of a technology. Let go, it gives way to the kept one, or stays down until the sequence
   * goes on.
   *
   * @param {string | null} tech - Null lets it go; a technology without a key does the same.
   * @param {boolean} strike - A click or a tap: a deeper press and a ring of light through the gaps.
   */
  public press(tech: string | null, strike: boolean = false): void {
    if (this.destroyed) return;
    const key: KeyState | undefined = tech === null ? undefined : this.find(tech);
    if (!key) {
      if (!this.hand) return;
      this.hand = null;
      this.wait = AFTER_READER;
      this.answer(this.scene.release());
      return;
    }
    this.hand = key;
    const other: boolean = this.scene.lower(key, true);
    if (strike && this.playing) {
      this.scene.strike(key);
      this.moving = true;
    }
    this.answer(other);
  }

  /**
   * Method keep
   *
   * @description
   * Leaves the key of a technology down, whatever the pointer does: the sequence waits, and the pad keeps its
   * light while another key is held. The key kept before the first picture is already down in it.
   *
   * @param {string | null} tech - Null lets it come back up, and the sequence goes on from it at once; a technology
   *   without a key does the same.
   */
  public keep(tech: string | null): void {
    const key: KeyState | null = tech === null ? null : (this.find(tech) ?? null);
    if (this.destroyed || key === this.kept) return;
    const before: KeyState | null = this.scene.current;
    this.kept = key;
    this.scene.keep(key);
    // Its light may have to come back to the pad, even when no key moves.
    this.moving = true;
    if (key) this.answer(key !== before);
    else {
      this.hand = null;
      this.answer(this.live && this.next());
    }
  }

  /**
   * Method lean
   *
   * @description
   * Leans the camera towards the pointer.
   *
   * @param {number} x - From -0.5 on the left to 0.5 on the right, 0 at rest.
   * @param {number} y - From -0.5 at the top to 0.5 at the bottom, 0 at rest.
   */
  public lean(x: number, y: number): void {
    if (this.destroyed || !this.playing || this.quality.sparse) return;
    this.lead[0] = Math.min(0.5, Math.max(-0.5, x));
    this.lead[1] = Math.min(0.5, Math.max(-0.5, y));
    this.moving = true;
    this.wake();
  }

  /**
   * Method destroy
   *
   * @description
   * Frees the context, the listeners and the loop. The canvas cannot be drawn on again.
   */
  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.listeners.abort();
    this.halt();
    this.renderer = null;
    // It frees all the card holds. The browser would otherwise keep the context until it collects the canvas, and it
    // has few of them.
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
    this.settleReady(false);
  }

  /**
   * Makes everything the card holds, at the start and after a loss. It starts in its own task, once the owner has
   * given the pad its place: a canvas that changes its size while the programs compile holds the page.
   */
  private build(): void {
    const card: PadCard = readCard(this.gl);
    const pen: CanvasRenderingContext2D | null = sharpenPen(this.canvas.ownerDocument);
    this.preparing = setTimeout((): void => {
      this.renderer = new PadRenderer(
        this.gl,
        card,
        pen,
        this.scene.keys,
        this.grid,
        this.options.logos,
      );
      this.prepare(this.renderer);
    }, 0);
  }

  /** Prepares the card by slices, so that the page stays free, then starts. */
  private prepare(renderer: PadRenderer): void {
    // The event of a loss comes later than the loss.
    if (this.gl.isContextLost()) return;
    if (!renderer.prepare(SLICE)) {
      this.preparing = setTimeout((): void => this.prepare(renderer), BETWEEN);
      return;
    }
    this.live = renderer.open();
    if (!this.live) {
      this.settleReady(false);
      return;
    }
    this.begin();
    if (this.placement) {
      this.resize();
      this.redraw();
    }
  }

  /** Lights the first technology, unless the reader was faster, and says so. */
  private begin(): void {
    if (this.begun) return;
    this.begun = true;
    if (!this.scene.current) this.next();
    if (this.scene.current) this.tell(this.scene.current);
  }

  /** The browser took the context: it gives it back only to who asks. */
  private lose(event: Event): void {
    event.preventDefault();
    this.halt();
    this.renderer = null;
  }

  private find(tech: string): KeyState | undefined {
    return this.scene.keys.find((key: KeyState): boolean => key.tech === tech);
  }

  /** Shows what the reader did: at once in a still picture, in the next frame otherwise. */
  private answer(other: boolean): void {
    if (other) this.moving = true;
    if (this.live && !this.playing && this.moving) this.redraw();
    else this.wake();
    if (other && this.live && this.scene.current) this.tell(this.scene.current);
  }

  private tell({ tech }: KeyState): void {
    if (tech !== null) this.options.lit(tech);
  }

  /** Gives the canvas the pixels that this machine can draw in time. */
  private resize(): void {
    if (!this.placement) return;
    const { width, height }: PadPlacement = this.placement;
    const density: number =
      this.quality.scale *
      Math.min(
        Math.max(globalThis.devicePixelRatio || 1, DENSITY.least),
        DENSITY.most,
        Math.sqrt(MOST_PIXELS / (width * height)),
      );
    const columns: number = Math.max(2, Math.round(width * density));
    const rows: number = Math.max(2, Math.round(height * density));
    // A canvas given a size is emptied, even when it is the same one.
    if (columns * rows > this.canvas.width * this.canvas.height * LARGER) this.quality.ask();
    if (this.canvas.width !== columns) this.canvas.width = columns;
    if (this.canvas.height !== rows) this.canvas.height = rows;
    if (this.live) this.renderer?.resize(columns, rows);
  }

  /** Turns the camera where it stands now. */
  private aim(): void {
    if (!this.placement) return;
    const { yaw, tilt }: typeof SWAY = SWAY;
    this.camera.aim(
      this.placement,
      CAMERA.yaw + Math.sin(this.drift * 0.23) * yaw.drift + (this.leaned[0] ?? 0) * 2 * yaw.lean,
      CAMERA.tilt +
        Math.sin(this.drift * 0.17) * tilt.drift -
        (this.leaned[1] ?? 0) * 2 * tilt.lean,
    );
  }

  /** Whether the sequence goes on by itself: a key that the reader holds or left down stops it. */
  private get waiting(): boolean {
    return !this.hand && !this.kept && this.sequence.length > 0;
  }

  /** Whether the camera moves by itself. */
  private get drifting(): boolean {
    return !this.quality.sparse;
  }

  /** Draws at once: the canvas is empty, or still pictures have no next frame. */
  private redraw(): void {
    this.moving = true;
    if (!this.live || !this.visible || !this.placement) return;
    if (!this.playing) {
      this.scene.settle();
      this.moving = false;
    }
    this.draw();
    this.wake();
  }

  private draw(): void {
    if (!this.renderer || !this.placement) return;
    this.renderer.draw(this.scene, this.camera, this.placement.fade / this.placement.width);
    this.settleReady(true);
  }

  /** Asks for the next frame, or waits for the next turn, or for the next try, when nothing moves until then. */
  private wake(): void {
    if (!this.live || !this.visible || !this.placement || !this.playing) return;
    if (this.moving || this.drifting) {
      clearTimeout(this.timer);
      this.timer = undefined;
      this.frame ||= requestAnimationFrame(this.step);
    } else if (this.waiting || this.quality.hopeful) {
      this.timer ??= setTimeout(
        (): void => {
          this.timer = undefined;
          if (!this.waiting) this.quality.hope();
          this.wait = 0;
          this.moving = true;
          this.wake();
        },
        (this.waiting ? this.wait : NEXT_TRY) * 1000,
      );
    } else this.stop();
  }

  /** One frame. A property, so that asking for the next one makes no function. */
  private readonly step: (now: number) => void = (now: number): void => {
    this.frame = 0;
    if (!this.live) return;
    // The card is still busy with the picture that is being timed.
    if (this.mark) {
      this.frame = requestAnimationFrame(this.step);
      return;
    }
    const { quality }: this = this;
    const elapsed: number = this.last ? Math.max(0, now - this.last) / 1000 : 0;
    if (this.last) quality.watch(elapsed);
    this.last = now;
    this.count(Math.min(LONGEST_WAIT, elapsed));
    this.advance(Math.min(quality.sparse ? LONGEST_SPARSE_STEP : LONGEST_STEP, elapsed || 1 / 60));
    this.aim();
    this.draw();
    if (quality.doubt || quality.sparse) this.time();
    if (!this.moving && !this.drifting) this.last = 0;
    this.wake();
  };

  /** Gives its turn to the next technology, in real time: a slow machine does not hold it back. */
  private count(seconds: number): void {
    if (!this.waiting) return;
    this.wait -= seconds;
    if (this.wait <= 0 && this.next() && this.scene.current) this.tell(this.scene.current);
  }

  /** Moves everything for a while. */
  private advance(seconds: number): void {
    this.moving = this.scene.advance(seconds);
    if (this.quality.sparse) return;
    this.drift += seconds;
    const share: number = 1 - Math.exp(-seconds / LEAN_TIME);
    for (let axis: number = 0; axis < 2; axis++) {
      const goal: number = this.lead[axis] ?? 0;
      const now: number = this.leaned[axis] ?? 0;
      const far: boolean = Math.abs(goal - now) > STEADY;
      this.leaned[axis] = far ? now + (goal - now) * share : goal;
      this.moving ||= far;
    }
  }

  /** Lights the technology that follows the one that is lit; returns whether there was another one. */
  private next(): boolean {
    this.wait = TURN;
    const lit: number = this.sequence.findIndex(
      (key: KeyState): boolean => key === this.scene.current,
    );
    this.turn = ((lit < 0 ? this.turn : lit) + 1) % this.sequence.length;
    const key: KeyState | undefined = this.sequence[this.turn];
    return key !== undefined && this.scene.lower(key, false);
  }

  /** Times the picture that was just ordered, without holding the page: its end is asked for now and then. */
  private time(): void {
    this.mark = this.renderer?.mark() ?? null;
    if (!this.mark) return;
    this.marked = performance.now();
    this.poll = setTimeout(this.check, 1);
  }

  private readonly check: () => void = (): void => {
    if (!this.mark || !this.renderer) return;
    if (!this.renderer.passed(this.mark)) {
      this.poll = setTimeout(this.check, 1);
      return;
    }
    this.mark = null;
    if (!this.visible) return;
    const told: number = performance.now() - this.marked;
    if (this.quality.judge(this.quality.unsure(told) ? this.weigh() : told)) {
      this.resize();
      this.redraw();
      this.time();
    } else this.wake();
  };

  /** Time of the same picture once more, to the last pixel: it holds the page, so only a doubt calls for it. */
  private weigh(): number {
    const start: number = performance.now();
    this.draw();
    this.renderer?.wait();
    return performance.now() - start;
  }

  /** Stops the loop; the pad stays as it is. */
  private stop(): void {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.timer);
    this.frame = this.last = 0;
    this.timer = undefined;
  }

  /** Stops everything, the preparation included. */
  private halt(): void {
    this.stop();
    clearTimeout(this.preparing);
    clearTimeout(this.poll);
    this.mark = null;
    this.live = false;
  }
  // #endregion
}

/** Where the light of the pad comes out at its foot: under its front corner, off the picture when it is large. */
function footOf({ left, x, unit }: PadPlacement): PadPlace {
  return { foot: left + x - unit * 1.7, unit };
}

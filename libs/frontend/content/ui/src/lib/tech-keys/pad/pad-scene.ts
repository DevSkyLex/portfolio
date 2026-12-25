import type { PadKey } from '@internal/content-web-ui/lib/tech-keys/models/pad-key/pad-key.interface';
import { keyLight, type KeyLight } from '@internal/content-web-ui/lib/tech-keys/pad/pad-light';

/** Spring of a key: the reader's finger is firm, the pad presses its own keys gently, and lets them rise slowly. */
const SPRINGS: Readonly<
  Record<'held' | 'down' | 'up', { readonly stiffness: number; readonly damping: number }>
> = {
  held: { stiffness: 260, damping: 26 },
  down: { stiffness: 44, damping: 12.2 },
  up: { stiffness: 60, damping: 11.5 },
};

/** Longest step of the spring, in seconds: a slow machine takes several of them in a frame. */
const SPRING_STEP: number = 0.005;

/** How much deeper a strike goes, and how fast that dies, per second. */
const KICK: { readonly depth: number; readonly fall: number } = { depth: 0.32, fall: 2.2 };

/** Time a light takes to come and to go, and the room to follow, in seconds. */
const FADES: { readonly on: number; readonly off: number; readonly room: number } = {
  on: 0.11,
  off: 0.42,
  room: 0.35,
};

/** Life of the ring of light of a strike, in seconds, and how far it runs, in keys. */
const RING: { readonly life: number; readonly start: number; readonly reach: number } = {
  life: 0.8,
  start: 0.4,
  reach: 4.2,
};

/**
 * Interface KeyState
 * @interface KeyState
 *
 * @description
 * A key as it stands now. It changes in place: a frame allocates nothing.
 */
export interface KeyState extends Pick<PadKey, 'tech' | 'column' | 'row' | 'leading'> {
  // #region Properties
  readonly shine: KeyLight;

  /** How far it is down: 0 up, 1 down, a little more under a strike. */
  depth: number;

  speed: number;

  /** Its light: 0 off, 1 on, more under a strike. */
  light: number;

  /** What is left of a strike. */
  kick: number;

  /** Whether it is down: the one that went down last, and the kept one. */
  down: boolean;

  /** Whether the reader holds it. */
  held: boolean;
  // #endregion
}

/**
 * Function moveKey
 *
 * @description
 * Moves a key and its light for a while.
 *
 * @param {KeyState} key - Key, changed in place.
 * @param {number} seconds - Time since the last frame.
 *
 * @returns {boolean} Whether it is still moving; at rest it stands exactly up or down.
 */
export function moveKey(key: KeyState, seconds: number): boolean {
  const goal: number = key.down ? 1 + key.kick : 0;
  const { stiffness, damping }: (typeof SPRINGS)['up'] =
    SPRINGS[key.down ? (key.held ? 'held' : 'down') : 'up'];
  const steps: number = Math.max(1, Math.ceil(seconds / SPRING_STEP));
  const step: number = seconds / steps;
  for (let index: number = 0; index < steps; index++) {
    key.speed += (stiffness * (goal - key.depth) - damping * key.speed) * step;
    key.depth += key.speed * step;
  }
  // The light comes on as the key reaches the bottom, like a contact.
  const contact: number = Math.min(1, Math.max(0, (key.depth - 0.12) / 0.7));
  const light: number = key.down ? contact * (1 + key.kick * 1.6) : 0;
  key.kick = Math.max(0, key.kick - seconds * KICK.fall);
  key.light +=
    (light - key.light) * (1 - Math.exp(-seconds / (light > key.light ? FADES.on : FADES.off)));

  const end: number = key.down ? 1 : 0;
  if (
    key.kick > 0 ||
    Math.abs(key.depth - end) > 1e-3 ||
    Math.abs(key.speed) > 1e-2 ||
    Math.abs(key.light - end) > 4e-3
  )
    return true;
  restKey(key);
  return false;
}

/** Puts a key where it ends. */
function restKey(key: KeyState): void {
  key.depth = key.light = key.down ? 1 : 0;
  key.speed = key.kick = 0;
}

/**
 * Class PadScene
 * @class PadScene
 *
 * @description
 * What moves on the pad: its keys, their light, the light of the whole pad, and the ring of a strike.
 */
export class PadScene {
  // #region Properties
  /** Keys, the closest row first: the drawing then hides the ones behind before it lights them. */
  public readonly keys: readonly KeyState[];

  /** Light that fills the pad and its frame. */
  public readonly room: Float32Array = new Float32Array(3);

  /** Ring of light: its middle, its radius, and its power, 0 when there is none. */
  public readonly ring: Float32Array = new Float32Array(4);

  /** Colour of the ring. */
  public readonly ringHue: Float32Array = new Float32Array(3);

  private down: KeyState | null = null;

  /** Key left down: it stays so whatever the reader holds, and the pad keeps its light. */
  private kept: KeyState | null = null;

  private ringAge: number = RING.life;
  // #endregion

  // #region Constructor
  public constructor(keys: readonly PadKey[]) {
    this.keys = keys
      .map(({ tech, column, row, leading, hues }: PadKey): KeyState => ({
        tech,
        column,
        row,
        leading,
        shine: keyLight(hues),
        depth: 0,
        speed: 0,
        light: 0,
        kick: 0,
        down: false,
        held: false,
      }))
      .sort((a: KeyState, b: KeyState): number => a.row - b.row || a.column - b.column);
  }
  // #endregion

  // #region Methods
  /** The key that went down last; there is one as soon as the pad is played or pressed. */
  public get current(): KeyState | null {
    return this.down;
  }

  /**
   * Method lower
   *
   * @description
   * Presses a key and lets go of the other one, unless it is kept.
   *
   * @param {KeyState} key - Key of the pad.
   * @param {boolean} held - Whether the reader holds it.
   *
   * @returns {boolean} Whether it was another one.
   */
  public lower(key: KeyState, held: boolean): boolean {
    const other: boolean = key !== this.down;
    if (this.down && other) {
      this.down.held = false;
      this.down.down = this.down === this.kept;
    }
    // The first light does not come out of the dark: the room around already has it.
    const first: boolean = this.down === null;
    key.down = true;
    key.held = held;
    this.down = key;
    if (first) this.fill(1);
    return other;
  }

  /**
   * Method keep
   *
   * @description
   * Leaves a key down until it is told otherwise. The pad opens with the first one already down.
   *
   * @param {KeyState | null} key - Null keeps none: the last one stays down until another one goes.
   */
  public keep(key: KeyState | null): void {
    if (this.kept && this.kept !== this.down) this.kept.down = false;
    this.kept = key;
    if (!key) return;
    const first: boolean = this.down === null;
    this.lower(key, key.held);
    if (first) restKey(key);
  }

  /**
   * Method release
   *
   * @description
   * The reader lets go: the key gives way to the one that is kept, or stays down until another one goes.
   *
   * @returns {boolean} Whether it gave way.
   */
  public release(): boolean {
    if (this.kept) return this.lower(this.kept, false);
    if (this.down) this.down.held = false;
    return false;
  }

  /**
   * Method strike
   *
   * @description
   * Drives a key deeper, and sends a ring of its light through the gaps.
   *
   * @param {KeyState} key - Key that is down.
   */
  public strike(key: KeyState): void {
    key.kick = KICK.depth;
    for (let part: number = 0; part < 3; part++) this.ringHue[part] = mean(key.shine, part);
    this.ring[0] = key.column;
    this.ring[1] = key.row;
    this.ringAge = 0;
    this.spread(0);
  }

  /**
   * Method advance
   *
   * @description
   * Moves everything for a while.
   *
   * @param {number} seconds - Time since the last frame.
   *
   * @returns {boolean} Whether something is still moving.
   */
  public advance(seconds: number): boolean {
    let moving: boolean = false;
    for (const key of this.keys) moving = moveKey(key, seconds) || moving;
    moving = this.fill(1 - Math.exp(-seconds / FADES.room)) || moving;
    return this.spread(seconds) || moving;
  }

  /** Puts everything where it ends, without a move. */
  public settle(): void {
    this.keys.forEach(restKey);
    this.fill(1);
    this.spread(RING.life);
  }

  /** Brings the light of the pad closer to the one of the key that is kept, or down. */
  private fill(share: number): boolean {
    const source: KeyState | null = this.kept ?? this.down;
    let moving: boolean = false;
    for (let part: number = 0; part < 3; part++) {
      const goal: number = source ? mean(source.shine, part) : 0;
      const now: number = this.room[part] ?? 0;
      const far: boolean = share < 1 && Math.abs(goal - now) > 2e-3;
      this.room[part] = far ? now + (goal - now) * share : goal;
      moving ||= far;
    }
    return moving;
  }

  /** Lets the ring run: fast out of the key, then slower and weaker. */
  private spread(seconds: number): boolean {
    if (this.ringAge >= RING.life) return false;
    this.ringAge = Math.min(RING.life, this.ringAge + seconds);
    const left: number = 1 - this.ringAge / RING.life;
    this.ring[2] = RING.start + RING.reach * (1 - left ** 1.5);
    this.ring[3] = left ** 1.2;
    return true;
  }
  // #endregion
}

/** Mean of the two ends of a light, for one of its parts. */
function mean(shine: KeyLight, part: number): number {
  return ((shine.from[part] ?? 0) + (shine.to[part] ?? 0)) / 2;
}

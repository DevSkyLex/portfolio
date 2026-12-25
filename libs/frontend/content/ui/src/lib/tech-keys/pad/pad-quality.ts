/** Sizes of the drawing, from the sharpest: shares of the number of pixels of its side. */
const SCALES: readonly number[] = [1, 0.82, 0.67, 0.55];

/** Beyond this time between two frames, in seconds, the pad no longer looks smooth. */
const SLOW_FRAME: number = 0.024;

/** Time a picture may take, in milliseconds, for sixty of them in a second and some room for the page. */
const BUDGET: number = 13;

/** At the smallest size, beyond this time the pad gives up its slow move and only shows its presses. */
const HOPELESS: number = 26;

/**
 * Some browsers only tell the end of a picture a few frames later (WebKit): up to this time, in milliseconds,
 * a late answer does not prove a slow picture.
 */
const CERTAIN: number = 100;

/** Slow time, in seconds, before a doubt; it doubles each time the pad was not the cause. */
const PATIENCE: number = 0.5;

/** Smooth time, in seconds, before a larger size is tried again. */
const CALM: number = 12;

/** Pictures timed for a decision: the page may have been busy during one of them. */
const TRIALS: number = 3;

/** Quick pictures in a row that give its slow move back to a pad that had given it up, once. */
const RECOVERY: number = 8;

/** Pictures drawn for nothing else than this recovery: a machine that is really slow is then left alone. */
const HOPES: number = 20;

/**
 * Class PadQuality
 * @class PadQuality
 *
 * @description
 * Chooses how sharp the pad is drawn on this machine. Slow frames only raise a doubt: a display held at
 * thirty frames a second, or a busy page, are not the fault of the drawing. The pictures are then timed, and
 * their own cost decides. A size that turned out too large twice is never tried again, so the choice always
 * settles.
 *
 * The first pictures are always timed: without a graphics card the browser accepts new ones long before it has
 * drawn the last, and the page would run seconds behind before a frame came late.
 */
export class PadQuality {
  // #region Properties
  /** Whether the next pictures must be timed, each one before the next is ordered. */
  public doubt: boolean = true;

  /** Whether the camera must stand still, for want of time. */
  public sparse: boolean = false;

  private level: number = 0;

  private readonly refusals: number[] = SCALES.map((): number => 0);

  private patience: number = PATIENCE;

  private slow: number = 0;

  private slowFrames: number = 0;

  private calm: number = 0;

  private trials: number = 0;

  private cost: number = Infinity;

  /** Whether slow frames raised the doubt: only then does an answer teach patience. */
  private accused: boolean = false;

  private recovered: boolean = false;

  private hopes: number = HOPES;
  // #endregion

  // #region Methods
  /** Share of the pixels of a side that is drawn. */
  public get scale(): number {
    return SCALES[this.level] ?? 1;
  }

  /** Whether a pad that gave up its slow move is worth a few more pictures, to know if the machine was only busy. */
  public get hopeful(): boolean {
    return this.sparse && !this.recovered && this.hopes > 0;
  }

  /** Takes one of these pictures off. */
  public hope(): void {
    this.hopes--;
  }

  /**
   * Method watch
   *
   * @description
   * Takes the time between two frames of a move, and raises a doubt when it is worth one.
   *
   * @param {number} seconds - Time since the last frame.
   */
  public watch(seconds: number): void {
    if (this.sparse || this.doubt) return;
    if (seconds > SLOW_FRAME) {
      this.slow += seconds;
      this.slowFrames++;
      this.calm = 0;
    } else {
      this.slow = Math.max(0, this.slow - seconds / 2);
      if (this.slow === 0) this.slowFrames = 0;
      this.calm += seconds;
    }
    const tooSlow: boolean = this.slow > this.patience && this.slowFrames >= TRIALS;
    const calmEnough: boolean = this.calm > CALM && this.mayRise();
    if (!tooSlow && !calmEnough) return;
    this.ask();
    this.accused = tooSlow;
  }

  /**
   * Method ask
   *
   * @description
   * Asks for new timings: the pictures changed size, or something looks slow.
   */
  public ask(): void {
    if (this.sparse) return;
    this.doubt = true;
    this.accused = false;
    this.trials = this.slow = this.slowFrames = this.calm = 0;
    this.cost = Infinity;
  }

  /**
   * Method unsure
   *
   * @description
   * Whether a time may be the one of the browser and not the one of the picture, and matters: for a decision, or to
   * know if a machine that was busy is free again.
   *
   * @param {number} milliseconds - Time before the browser told the end of the drawing.
   *
   * @returns {boolean} Whether the picture must be weighed another way.
   */
  public unsure(milliseconds: number): boolean {
    return (this.doubt || this.hopeful) && milliseconds > BUDGET && milliseconds < CERTAIN;
  }

  /**
   * Method judge
   *
   * @description
   * Takes the cost of a picture, and decides once it has enough of them.
   *
   * @param {number} milliseconds - Time from the order to the end of the drawing.
   *
   * @returns {boolean} Whether the size changed.
   */
  public judge(milliseconds: number): boolean {
    if (this.sparse) this.recover(milliseconds);
    if (!this.doubt) return false;
    this.cost = Math.min(this.cost, milliseconds);
    if (++this.trials < TRIALS) return false;
    this.doubt = false;
    const cost: number = this.cost;
    const level: number = this.level;
    if (cost > BUDGET) {
      if (level === SCALES.length - 1) {
        this.sparse = cost > HOPELESS;
        this.trials = 0;
        this.patience *= 2;
        return false;
      }
      this.refusals[level] = (this.refusals[level] ?? 0) + 1;
      do this.level++;
      while (this.level < SCALES.length - 1 && this.expected(this.level, cost, level) > BUDGET);
      // The new size is timed at once: a machine without a graphics card must not go through the stairs.
      this.ask();
      return true;
    }
    if (this.mayRise() && this.expected(level - 1, cost, level) < BUDGET * 0.7) {
      this.level--;
      return true;
    }
    if (this.accused) this.patience *= 2;
    return false;
  }

  /** The machine may only have been busy with the opening of the page. */
  private recover(milliseconds: number): void {
    if (this.recovered) return;
    this.trials = milliseconds < BUDGET ? this.trials + 1 : 0;
    if (this.trials < RECOVERY) return;
    this.recovered = true;
    this.sparse = false;
  }

  /** Whether the next larger size deserves another chance. */
  private mayRise(): boolean {
    return this.level > 0 && (this.refusals[this.level - 1] ?? 0) < 2;
  }

  /** Cost of a size, from the one of another: it follows the number of pixels. */
  private expected(level: number, cost: number, measured: number): number {
    return cost * ((SCALES[level] ?? 1) / (SCALES[measured] ?? 1)) ** 2;
  }
  // #endregion
}

/** A function of a context, as the pad calls it. */
type Answer = (...given: readonly unknown[]) => unknown;

/** Numbers given to the constants of a context: only their identity counts. */
const CONSTANTS: Map<string, number> = new Map<string, number>();

function constant(name: string): number {
  const known: number | undefined = CONSTANTS.get(name);
  if (known !== undefined) return known;
  CONSTANTS.set(name, CONSTANTS.size + 1);
  return CONSTANTS.size;
}

/**
 * Class FakeCard
 * @class FakeCard
 *
 * @description
 * Stands for WebGL2, that jsdom does not have: it draws nothing and counts what it is asked for, so that the
 * life of the pad can be followed.
 */
export class FakeCard {
  // #region Properties
  /** Whether the programs work. */
  public links: boolean = true;

  /** Whether the programs are compiled: they are in the background. */
  public compiled: boolean = true;

  /** Whether the context was taken. */
  public lost: boolean = false;

  /** Whether the card accepts colours brighter than the screen. */
  public bright: boolean = true;

  /** Milliseconds before the browser tells the end of a picture; a pixel is read back at once. */
  public late: number = 0;

  public readonly gl: WebGL2RenderingContext;

  /** Numbers of the keys in the last picture: how deep each one is, and its light. */
  public keys: readonly number[] = [];

  private ordered: number = 0;

  private readonly calls: Map<string, number> = new Map<string, number>();
  // #endregion

  // #region Constructor
  public constructor() {
    const answers: Readonly<Record<string, Answer>> = {
      isContextLost: (): boolean => this.lost,
      getExtension: (name: unknown): unknown => this.extension(String(name)),
      getInternalformatParameter: (): Int32Array => new Int32Array([8, 4]),
      checkFramebufferStatus: (): number =>
        constant(this.bright ? 'FRAMEBUFFER_COMPLETE' : 'FRAMEBUFFER_UNSUPPORTED'),
      getProgramParameter: (_: unknown, name: unknown): unknown =>
        name === constant('LINK_STATUS')
          ? this.links
          : name === constant('ACTIVE_UNIFORMS')
            ? 2
            : this.compiled,
      getActiveUniform: (_: unknown, index: unknown): { name: string } => ({
        name: index === 0 ? 'uCamera' : 'uLights[0]',
      }),
      bufferSubData: (_: unknown, __: unknown, numbers: unknown): void => {
        this.keys = [...(numbers as Float32Array)];
      },
      fenceSync: (): object => {
        this.ordered = performance.now();
        return {};
      },
      clientWaitSync: (): number =>
        constant(
          performance.now() - this.ordered < this.late ? 'TIMEOUT_EXPIRED' : 'CONDITION_SATISFIED',
        ),
    };
    this.gl = new Proxy<object>(
      {},
      {
        get: (_: object, name: string | symbol): unknown => {
          const key: string = String(name);
          if (/^[A-Z][A-Z\d_]+$/.test(key)) return constant(key);
          return (...given: readonly unknown[]): unknown => {
            this.calls.set(key, this.count(key) + 1);
            return key in answers ? answers[key]?.(...given) : {};
          };
        },
      },
    ) as WebGL2RenderingContext;
  }
  // #endregion

  // #region Methods
  /** Pictures drawn so far. */
  public get pictures(): number {
    return this.count('drawElementsInstanced');
  }

  /** Times a function of the context was called. */
  public count(name: string): number {
    return this.calls.get(name) ?? 0;
  }

  private extension(name: string): unknown {
    if (name === 'WEBGL_lose_context')
      return {
        loseContext: (): void => {
          this.lost = true;
        },
      };
    if (name === 'KHR_parallel_shader_compile')
      return { COMPLETION_STATUS_KHR: constant('COMPLETION_STATUS_KHR') };
    return {};
  }
  // #endregion
}

/**
 * Function fakePen
 *
 * @description
 * Stands for the 2D context that the logos are drawn on: every drawing comes out as a plain square.
 *
 * @returns {CanvasRenderingContext2D} Context that knows what the drawing of the logos uses.
 */
export function fakePen(): CanvasRenderingContext2D {
  const nothing: Answer = (): void => undefined;
  return {
    setTransform: nothing,
    clearRect: nothing,
    fill: nothing,
    stroke: nothing,
    getImageData: (_: number, __: number, width: number, height: number) => ({
      data: new Uint8ClampedArray(width * height * 4).fill(255),
    }),
  } as unknown as CanvasRenderingContext2D;
}

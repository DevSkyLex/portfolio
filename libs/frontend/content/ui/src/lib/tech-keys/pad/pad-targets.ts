import type { PadCard } from '@internal/content-web-ui/lib/tech-keys/pad/pad-card';

/** Times the picture is halved for the glow. */
const HALVINGS: number = 6;

/**
 * Interface PadPicture
 * @interface PadPicture
 *
 * @description
 * A picture the card draws in, and reads.
 */
export interface PadPicture {
  // #region Properties
  readonly texture: WebGLTexture;

  readonly frame: WebGLFramebuffer;

  readonly width: number;

  readonly height: number;
  // #endregion
}

/**
 * Class PadTargets
 * @class PadTargets
 *
 * @description
 * Pictures between the scene and the screen, for one size of the canvas.
 */
export class PadTargets {
  // #region Properties
  /** Where the scene is drawn, with its smooth edges and its depth. */
  public readonly scene: WebGLFramebuffer;

  /** The scene, ready to be read. */
  public readonly flat: PadPicture;

  /** Smaller and smaller pictures of the glow. */
  public readonly glow: readonly PadPicture[];

  private readonly buffers: readonly WebGLRenderbuffer[];
  // #endregion

  // #region Constructor
  public constructor(
    private readonly gl: WebGL2RenderingContext,
    { format, samples }: PadCard,
    public readonly width: number,
    public readonly height: number,
  ) {
    this.scene = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene);
    const buffer = (kind: number, place: number): WebGLRenderbuffer => {
      const created: WebGLRenderbuffer = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, created);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, kind, width, height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, place, gl.RENDERBUFFER, created);
      return created;
    };
    this.buffers = [
      buffer(format, gl.COLOR_ATTACHMENT0),
      buffer(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT),
    ];
    this.flat = this.picture(format, width, height);
    this.glow = Array.from({ length: HALVINGS }, (_: unknown, index: number): PadPicture =>
      this.picture(format, Math.max(2, width >> (index + 1)), Math.max(2, height >> (index + 1))),
    );
  }
  // #endregion

  // #region Methods
  public free(): void {
    const { gl }: this = this;
    this.buffers.forEach((buffer: WebGLRenderbuffer): void => gl.deleteRenderbuffer(buffer));
    gl.deleteFramebuffer(this.scene);
    for (const { texture, frame } of [this.flat, ...this.glow]) {
      gl.deleteTexture(texture);
      gl.deleteFramebuffer(frame);
    }
  }

  private picture(format: number, width: number, height: number): PadPicture {
    const { gl }: this = this;
    const texture: WebGLTexture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const frame: WebGLFramebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, frame, width, height };
  }
  // #endregion
}

/** Samples of a pixel: the edges of the keys are its only sharp lines. */
const SAMPLES: number = 4;

/** Side of the picture that tries a format, in pixels. */
const TRIAL: number = 4;

/**
 * Interface PadCard
 * @interface PadCard
 *
 * @description
 * What the graphics card can do. Each of these answers holds the page until the card is free: they are all asked
 * at once, on a new context, and never again while it draws.
 */
export interface PadCard {
  // #region Properties
  /** Tells when a program is compiled; null where the browser cannot. */
  readonly parallel: KHR_parallel_shader_compile | null;

  /** Keeps a slanted texture sharp; null where the card cannot. */
  readonly sharpest: EXT_texture_filter_anisotropic | null;

  /** Format of the pictures: brighter than the screen where the card can, for the glow. */
  readonly format: number;

  /** Samples of a pixel in the scene. */
  readonly samples: number;
  // #endregion
}

/**
 * Function readCard
 *
 * @description
 * Asks the card what the pad needs to know.
 *
 * @param {WebGL2RenderingContext} gl - New context.
 *
 * @returns {PadCard} A format that was tried, and plain colours when the bright ones are refused.
 */
export function readCard(gl: WebGL2RenderingContext): PadCard {
  const deep: boolean = Boolean(
    gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float'),
  );
  const samplesOf = (format: number): number => {
    const most: Int32Array | null = gl.getInternalformatParameter(
      gl.RENDERBUFFER,
      format,
      gl.SAMPLES,
    ) as Int32Array | null;
    return Math.min(SAMPLES, most?.[0] ?? 0);
  };
  const samples: number = deep ? samplesOf(gl.RGBA16F) : 0;
  const bright: boolean = deep && accepts(gl, gl.RGBA16F, samples);
  return {
    parallel: gl.getExtension('KHR_parallel_shader_compile'),
    sharpest: gl.getExtension('EXT_texture_filter_anisotropic'),
    format: bright ? gl.RGBA16F : gl.RGBA8,
    samples: bright ? samples : samplesOf(gl.RGBA8),
  };
}

/** Tries a format on a very small picture. */
function accepts(gl: WebGL2RenderingContext, format: number, samples: number): boolean {
  const frame: WebGLFramebuffer = gl.createFramebuffer();
  const buffer: WebGLRenderbuffer = gl.createRenderbuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, TRIAL, TRIAL);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, buffer);
  const complete: boolean = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.deleteFramebuffer(frame);
  gl.deleteRenderbuffer(buffer);
  return complete;
}

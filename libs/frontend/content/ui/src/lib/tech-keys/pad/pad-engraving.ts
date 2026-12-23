import type { PadCard } from '@internal/content-web-ui/lib/tech-keys/pad/pad-card';
import {
  cutLogo,
  LOGO_BOX,
  measureLogo,
  type LogoCut,
  type LogoMeasure,
} from '@internal/content-web-ui/lib/tech-keys/pad/pad-logo';

/** Sides of the textures, in pixels: the exact drawing, and the soft ones of its light and of its edge. */
const SHARP: number = 512;
const SOFT: number = 128;

/** Pixels of the soft drawing that the edge and the light spread over. */
const EDGE_SPREAD: number = 1;
const LIGHT_SPREAD: number = 9;

/** A path of a logo. */
interface Stroke {
  readonly path: Path2D;
  readonly rule: CanvasFillRule;
}

/**
 * Function sharpenPen
 *
 * @description
 * Makes the canvas that the logos are drawn on. It is touched at once: its first stroke waits for the graphics
 * card, that is free before the programs compile, and is not after.
 *
 * @param {Document} document - Page; the canvas never enters it.
 *
 * @returns {CanvasRenderingContext2D | null} Null when the browser has none left.
 */
export function sharpenPen(document: Document): CanvasRenderingContext2D | null {
  const paper: HTMLCanvasElement = document.createElement('canvas');
  paper.width = paper.height = SHARP;
  const pen: CanvasRenderingContext2D | null = paper.getContext('2d', { willReadFrequently: true });
  pen?.clearRect(0, 0, SHARP, SHARP);
  return pen;
}

/**
 * Function blur
 *
 * @description
 * Softens a square picture in place: a moving mean along the rows, then along the columns, twice.
 *
 * @param {Float32Array} picture - Pixels, row after row.
 * @param {number} side - Pixels of a side.
 * @param {number} radius - Pixels of the mean on each side.
 */
export function blur(picture: Float32Array, side: number, radius: number): void {
  const line: Float32Array = new Float32Array(side);
  const width: number = 2 * radius + 1;
  for (const [next, row] of [
    [1, side],
    [side, 1],
    [1, side],
    [side, 1],
  ] as const)
    for (let index: number = 0; index < side; index++) {
      const start: number = index * row;
      for (let place: number = 0; place < side; place++)
        line[place] = picture[start + place * next] ?? 0;
      let sum: number = 0;
      for (let place: number = 0; place < radius; place++) sum += line[place] ?? 0;
      for (let place: number = 0; place < side; place++) {
        sum += line[place + radius] ?? 0;
        picture[start + place * next] = sum / width;
        sum -= line[place - radius] ?? 0;
      }
    }
}

/**
 * Class PadEngraving
 * @class PadEngraving
 *
 * @description
 * Cuts the logos: each one is drawn once from its paths, in two textures that hold a layer for each of them.
 * One logo takes a few milliseconds, so the caller spreads them over several tasks.
 */
export class PadEngraving {
  // #region Properties
  /** Drawings and their glow, for the shader. */
  public readonly logos: WebGLTexture;

  public readonly halos: WebGLTexture;

  private readonly sharp: Uint8Array = new Uint8Array(SHARP * SHARP);

  private readonly soft: Uint8Array = new Uint8Array(SOFT * SOFT * 2);

  private readonly edge: Float32Array = new Float32Array(SOFT * SOFT);

  private readonly halo: Float32Array = new Float32Array(SOFT * SOFT);
  // #endregion

  // #region Constructor
  public constructor(
    private readonly gl: WebGL2RenderingContext,
    { sharpest }: PadCard,
    private readonly pen: CanvasRenderingContext2D | null,
    layers: number,
  ) {
    const texture = (side: number, format: number): WebGLTexture => {
      const created: WebGLTexture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, created);
      gl.texStorage3D(
        gl.TEXTURE_2D_ARRAY,
        Math.log2(side) + 1,
        format,
        side,
        side,
        Math.max(1, layers),
      );
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (sharpest) gl.texParameterf(gl.TEXTURE_2D_ARRAY, sharpest.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      return created;
    };
    gl.activeTexture(gl.TEXTURE0);
    this.logos = texture(SHARP, gl.R8);
    this.halos = texture(SOFT, gl.RG8);
  }
  // #endregion

  // #region Methods
  /**
   * Method engrave
   *
   * @description
   * Draws a logo in a layer: at the size of its box to measure it, then at its own size.
   *
   * @param {string} markup - Drawing of the logo, as SVG.
   * @param {number} layer - Layer of both textures.
   *
   * @returns {LogoCut | null} How it was cut; null when there is nothing to draw.
   */
  public engrave(markup: string, layer: number): LogoCut | null {
    const { gl, pen, sharp }: this = this;
    if (!pen) return null;
    const strokes: Stroke[] = [
      ...new DOMParser().parseFromString(markup, 'image/svg+xml').querySelectorAll('path'),
    ].map((path: SVGPathElement): Stroke => ({
      path: new Path2D(path.getAttribute('d') ?? ''),
      rule: path.getAttribute('fill-rule') === 'evenodd' ? 'evenodd' : 'nonzero',
    }));
    const box: number = SHARP / 4;
    this.draw(pen, strokes, box, box / LOGO_BOX, LOGO_BOX / 2, LOGO_BOX / 2, 0);
    const measure: LogoMeasure | null = measureLogo(sharp.subarray(0, box * box), box);
    if (!measure) return null;
    const cut: LogoCut = cutLogo(measure);
    this.draw(pen, strokes, SHARP, SHARP * cut.scale, measure.x, LOGO_BOX - measure.y, cut.bolder);
    this.soften();
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.activeTexture(gl.TEXTURE0);
    this.upload(this.logos, layer, SHARP, gl.RED, sharp);
    this.upload(this.halos, layer, SOFT, gl.RG, this.soft);
    return cut;
  }

  /** Prepares the smaller sizes of the textures, once every logo is cut. */
  public finish(): void {
    const { gl }: this = this;
    gl.activeTexture(gl.TEXTURE0);
    for (const texture of [this.logos, this.halos]) {
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    }
  }

  /** Draws a logo around its middle, and reads its cover in `sharp`, the bottom row first as WebGL has it. */
  private draw(
    pen: CanvasRenderingContext2D,
    strokes: readonly Stroke[],
    side: number,
    scale: number,
    x: number,
    y: number,
    bolder: number,
  ): void {
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, side, side);
    pen.setTransform(scale, 0, 0, -scale, side / 2 - x * scale, side / 2 + y * scale);
    pen.lineWidth = bolder;
    pen.lineJoin = 'round';
    for (const { path, rule } of strokes) {
      pen.fill(path, rule);
      if (bolder > 0) pen.stroke(path);
    }
    const pixels: Uint8ClampedArray = pen.getImageData(0, 0, side, side).data;
    for (let index: number = 0; index < side * side; index++)
      this.sharp[index] = pixels[index * 4 + 3] ?? 0;
  }

  /** Makes the two soft drawings from the sharp one. */
  private soften(): void {
    const { sharp, soft, edge, halo }: this = this;
    const step: number = SHARP / SOFT;
    for (let y: number = 0; y < SOFT; y++)
      for (let x: number = 0; x < SOFT; x++) {
        let sum: number = 0;
        for (let row: number = 0; row < step; row++)
          for (let column: number = 0; column < step; column++)
            sum += sharp[(y * step + row) * SHARP + x * step + column] ?? 0;
        edge[y * SOFT + x] = halo[y * SOFT + x] = sum / step ** 2;
      }
    blur(edge, SOFT, EDGE_SPREAD);
    blur(halo, SOFT, LIGHT_SPREAD);
    for (let index: number = 0; index < SOFT * SOFT; index++) {
      soft[index * 2] = edge[index] ?? 0;
      soft[index * 2 + 1] = halo[index] ?? 0;
    }
  }

  private upload(
    texture: WebGLTexture,
    layer: number,
    side: number,
    format: number,
    pixels: Uint8Array,
  ): void {
    const { gl }: this = this;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
    gl.texSubImage3D(
      gl.TEXTURE_2D_ARRAY,
      0,
      0,
      0,
      layer,
      side,
      side,
      1,
      format,
      gl.UNSIGNED_BYTE,
      pixels,
    );
  }
  // #endregion
}

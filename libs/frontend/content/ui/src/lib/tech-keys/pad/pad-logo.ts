import { LOGO_SPAN } from '@internal/content-web-ui/lib/tech-keys/pad/pad-shape';

/** Side of the view box of a logo. */
export const LOGO_BOX: number = 24;

/** Share of its engraved square that a full square takes, and how much smaller drawings catch up. */
const SQUARE_SHARE: number = 0.68;
const CATCH_UP: number = 0.34;

/** How much larger a drawing in thin lines is, for each unit its strokes lack. */
const THIN_GAIN: number = 0.15;

/** Largest share of the square for the long side of a logo: its glow needs the rest. */
const LONGEST: number = 0.88;

/** Thinnest stroke that reads once it is engraved, in units of the view box. */
const THINNEST: number = 1.25;

/** Cuts, in sides of a key: a stroke is never much deeper than wide, or its lit floor would hide. */
const CUT: { readonly shallow: number; readonly deep: number; readonly ratio: number } = {
  shallow: 0.014,
  deep: 0.05,
  ratio: 0.85,
};

/**
 * Interface LogoMeasure
 * @interface LogoMeasure
 *
 * @description
 * What a drawing looks like, in units of its view box.
 */
export interface LogoMeasure {
  // #region Properties
  /** Middle of the drawing. */
  readonly x: number;

  readonly y: number;

  readonly width: number;

  readonly height: number;

  /** Area of its outline, holes included: what the eye takes for its size. */
  readonly outline: number;

  /** Mean width of its strokes. */
  readonly stroke: number;
  // #endregion
}

/**
 * Interface LogoCut
 * @interface LogoCut
 *
 * @description
 * How a logo is engraved.
 */
export interface LogoCut {
  // #region Properties
  /** Share of the engraved square for a unit of the view box. */
  readonly scale: number;

  /** What is added to its strokes, in units of the view box. */
  readonly bolder: number;

  /** Depth, in sides of a key. */
  readonly depth: number;
  // #endregion
}

/**
 * Function measureLogo
 *
 * @description
 * Measures a drawing from its pixels.
 *
 * @param {ArrayLike<number>} ink - Cover of each pixel, 0 to 255, row after row.
 * @param {number} side - Pixels of a side of the view box.
 *
 * @returns {LogoMeasure | null} Null for an empty drawing.
 */
export function measureLogo(ink: ArrayLike<number>, side: number): LogoMeasure | null {
  const unit: number = LOGO_BOX / side;
  const across: Span[] = Array.from({ length: side }, (): Span => ({ from: side, to: -1 }));
  const along: Span[] = Array.from({ length: side }, (): Span => ({ from: side, to: -1 }));
  let area: number = 0;
  let border: number = 0;
  const at = (x: number, y: number): number =>
    x < side && y < side ? (ink[y * side + x] ?? 0) / 255 : 0;
  for (let y: number = 0; y < side; y++)
    for (let x: number = 0; x < side; x++) {
      const here: number = at(x, y);
      area += here;
      border += Math.hypot(at(x + 1, y) - here, at(x, y + 1) - here);
      if (here < 0.5) continue;
      widen(across[y], x);
      widen(along[x], y);
    }
  const tall: Span = extent(across);
  const wide: Span = extent(along);
  if (tall.to < 0) return null;
  const size = (spans: readonly Span[]): number =>
    spans.reduce((sum: number, { from, to }: Span): number => sum + Math.max(0, to + 1 - from), 0);
  return {
    x: ((wide.from + wide.to + 1) / 2) * unit,
    y: ((tall.from + tall.to + 1) / 2) * unit,
    width: (wide.to + 1 - wide.from) * unit,
    height: (tall.to + 1 - tall.from) * unit,
    outline: Math.min(size(across), size(along)) * unit ** 2,
    stroke: border > 0 ? ((2 * area) / border) * unit : 0,
  };
}

/** Pixels between the first and the last one that are inked, both included. */
interface Span {
  from: number;
  to: number;
}

function widen(span: Span | undefined, place: number): void {
  if (!span) return;
  span.from = Math.min(span.from, place);
  span.to = Math.max(span.to, place);
}

/** Lines that hold ink. */
function extent(lines: readonly Span[]): Span {
  const span: Span = { from: lines.length, to: -1 };
  lines.forEach(({ to }: Span, index: number): void => {
    if (to >= 0) widen(span, index);
  });
  return span;
}

/**
 * Function cutLogo
 *
 * @description
 * Chooses the size, the weight and the depth of an engraving, so that it looks as large and as readable as
 * the ones beside it: a small or an open outline is drawn larger, a thin line is drawn bolder and less deep.
 *
 * @param {LogoMeasure} measure - What the drawing looks like.
 *
 * @returns {LogoCut} How to engrave it.
 */
export function cutLogo({ width, height, outline, stroke }: LogoMeasure): LogoCut {
  const bolder: number = Math.max(0, THINNEST - stroke);
  const longest: number = Math.max(width, height) + bolder;
  // Between its outline and its box: a slanted drawing leaves corners empty, but still reaches them.
  const seen: number = Math.sqrt(Math.max(outline, 1) * width * height);
  const share: number =
    SQUARE_SHARE * (LOGO_BOX ** 2 / seen) ** CATCH_UP * (1 + bolder * THIN_GAIN);
  const scale: number = Math.min(share / LOGO_BOX, LONGEST / longest);
  return {
    scale,
    bolder,
    depth: Math.min(
      CUT.deep,
      Math.max(CUT.shallow, (stroke + bolder) * scale * LOGO_SPAN * CUT.ratio),
    ),
  };
}

import type { ChartTone } from '@internal/ui/lib/chart/models/chart/chart-tone.type';

/**
 * Constant CHART_TONE_FILLS
 *
 * @description
 * Background class of each tone, for bars, segments, dots and legend swatches. Literal strings, so
 * that Tailwind finds every class.
 */
export const CHART_TONE_FILLS: Readonly<Record<ChartTone, string>> = {
  'chart-1': 'bg-chart-1',
  'chart-2': 'bg-chart-2',
  'chart-3': 'bg-chart-3',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  // Lighter in the light theme, where a protanope sees the danger red as dark as this grey.
  info: 'bg-info light:bg-info/70',
  muted: 'bg-fg-faint',
};

/**
 * Constant CHART_TONE_STROKES
 *
 * @description
 * Stroke class of each tone, for SVG lines.
 */
export const CHART_TONE_STROKES: Readonly<Record<ChartTone, string>> = {
  'chart-1': 'stroke-chart-1',
  'chart-2': 'stroke-chart-2',
  'chart-3': 'stroke-chart-3',
  success: 'stroke-success',
  warning: 'stroke-warning',
  danger: 'stroke-danger',
  info: 'stroke-info',
  muted: 'stroke-fg-faint',
};

/**
 * Constant CHART_EMPTY_FILL
 *
 * @description
 * Surface of an empty mark, one step off the background: a heatmap slot without any value and the
 * unfilled track of a bar, so that the full extent of every mark stays visible.
 */
export const CHART_EMPTY_FILL: string = 'bg-surface-raised';

/**
 * Constant CHART_HEAT_STEPS
 *
 * @description
 * Sequential ramp of `chart-1` over the surface, from the faintest to the strongest (more is stronger):
 * four steps, the faintest at 2:1 against the surface in both themes (D51) and the strongest short of
 * the full grey, so that a year of days stays calm. A zero or a slot without any value takes
 * CHART_EMPTY_FILL instead, so that it never reads as a small value.
 */
export const CHART_HEAT_STEPS: readonly string[] = [
  'bg-chart-1/46',
  'bg-chart-1/60',
  'bg-chart-1/75',
  'bg-chart-1/90',
];

/**
 * Constant CHART_TOOLTIP_CLASSES
 *
 * @description
 * Floating readout shared by the charts, above the mark it describes.
 */
export const CHART_TOOLTIP_CLASSES: string =
  'pointer-events-none absolute bottom-full z-10 mb-2 flex flex-col gap-1 rounded-sm border border-border bg-surface-float px-2 py-1.5 text-[12px]/4 whitespace-nowrap text-fg shadow-float';

/**
 * Constant CHART_EMPTY_CLASSES
 *
 * @description
 * Empty state of a chart without data: its note on the empty surface (CHART_EMPTY_FILL), centred in
 * the room the chart takes, so that a section keeps its height and reads as empty, not missing.
 */
export const CHART_EMPTY_CLASSES: string =
  'flex items-center justify-center rounded-xs bg-surface-raised px-4 text-[12px]/4 text-fg-faint';

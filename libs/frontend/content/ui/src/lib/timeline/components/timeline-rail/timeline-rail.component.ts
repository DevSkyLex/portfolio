import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Component TimelineRailComponent
 * @class TimelineRailComponent
 *
 * @description
 * Straight part of a line of the graph: a pale track, and over it the ink (`--stroke`) that the graph draws.
 * Its consumer places it. In the whole graph every track lies under every ink, so that the
 * edge of one never shows across the other.
 */
@Component({
  selector: 'content-timeline-rail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'absolute w-(--line) [-webkit-print-color-adjust:exact] [print-color-adjust:exact]',
    'aria-hidden': 'true',
  },
  template: `
    <span class="absolute inset-0 z-0 bg-border-control forced-colors:bg-[CanvasText]"></span>
    <span class="absolute inset-0 z-1 bg-(--stroke) forced-colors:hidden" data-line></span>
  `,
})
export class TimelineRailComponent {}

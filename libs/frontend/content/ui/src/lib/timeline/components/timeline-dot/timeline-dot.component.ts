import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Component TimelineDotComponent
 * @class TimelineDotComponent
 *
 * @description
 * Ring on a line of the graph, like a commit: a step without a logo, or an end of the graph. As thick as the
 * lines, its track lies under every ink like theirs, and it hides the line inside. Its consumer sizes and
 * places it.
 */
@Component({
  selector: 'content-timeline-dot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block [-webkit-print-color-adjust:exact] [print-color-adjust:exact]',
    'aria-hidden': 'true',
  },
  template: `
    <span
      class="absolute inset-0 z-0 rounded-full border-(length:--line) border-border-control forced-colors:z-3 forced-colors:border-[CanvasText]"
    ></span>
    <!-- Slips under the ink of the ring, whose border loses a fraction of a pixel at some zooms. Dropped with the colour of the page on a print without its backgrounds. -->
    <span
      class="absolute inset-[calc(var(--line)-1px)] z-2 rounded-full bg-surface [-webkit-print-color-adjust:economy] [print-color-adjust:economy]"
    ></span>
    <span
      class="absolute inset-0 z-2 rounded-full border-(length:--line) border-(--stroke) forced-colors:hidden"
      data-light
    ></span>
  `,
})
export class TimelineDotComponent {}

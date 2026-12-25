import { Directive, ElementRef, inject } from '@angular/core';
import { followEdgeLight } from '@internal/ui/lib/tile/utils/edge-light/edge-light.utils';

/**
 * Directive TileDirective
 * @class TileDirective
 *
 * @description
 * Ground of the public site (D59): the raised surface with the grain of the first screen, neutral at rest, whose edge takes
 * the colour of the site beside the pointer. It lays nothing out: the padding belongs to the consumer.
 */
@Directive({
  selector: '[uiTile]',
  host: {
    'data-slot': 'tile',
    class:
      'relative isolate rounded-2xl bg-surface-raised before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:grain after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:edge-light border-border forced-colors:border in-data-[contrast=more]:border',
  },
})
export class TileDirective {
  // #region Constructor
  public constructor() {
    const host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    followEdgeLight(host, (): HTMLElement => host);
  }
  // #endregion
}

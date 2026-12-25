import { ChangeDetectionStrategy, Component, input, type InputSignal } from '@angular/core';
import { StackLayersComponent, type StackLayers } from '@vfortin/content-web-ui';

/**
 * Component AboutDrawingComponent
 * @class AboutDrawingComponent
 *
 * @description
 * The drawing of the section, on its own so that its code loads when it approaches (D59). A deferred block
 * that named `content-stack-layers` would load the whole library it comes from.
 */
@Component({
  selector: 'content-about-drawing',
  imports: [StackLayersComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<content-stack-layers [layers]="layers()" />`,
  host: { class: 'block' },
})
export class AboutDrawingComponent {
  // #region Properties
  public readonly layers: InputSignal<StackLayers> = input.required<StackLayers>();
  // #endregion
}

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';
import type { StackLayers } from '@internal/content-web-ui/lib/stack-layers/models/stack-layers/stack-layers.interface';
import { TechIconComponent } from '@internal/content-web-ui/lib/tech/components/tech-icon/tech-icon.component';
import { techDefinition } from '@internal/content-web-ui/lib/tech/utils/tech-definition/tech-definition.utils';

/**
 * Component StackLayersComponent
 * @class StackLayersComponent
 *
 * @description
 * What fullstack means, in three sheets: an interface, its API and its database, crossed by one line that
 * goes from a button of the screen to a row of the table (D59). The interface is drawn, never the capture
 * of a project: projects are shown for themselves, not as decoration. No word stands on the drawing or
 * around it: the text of the section is read in one place, and the drawing says its layers in its
 * accessible name.
 *
 * Geometry: a sheet is 1000 x 520 units with corners of 20, turned by -45 degrees then flattened by half,
 * which is `matrix(.7071, -.35355, .7071, .35355, 0, 0)`; the sheets are 300 units apart and 10 thick in a
 * viewBox of 1077 x 1150. The logo of the API is HTML laid on the drawing with the same matrix: its
 * percentages come from that viewBox.
 */
@Component({
  selector: 'content-stack-layers',
  imports: [TechIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './stack-layers.component.html',
  host: { class: 'block min-w-0' },
})
export class StackLayersComponent {
  // #region Properties
  public readonly layers: InputSignal<StackLayers> = input.required<StackLayers>();

  /** What the drawing shows, for a reader who does not see it. */
  protected readonly label: Signal<string> = computed<string>((): string => {
    const { face, api, database }: StackLayers = this.layers();
    return $localize`:@@about.layers:Une application en trois couches : interface ${techDefinition(face).label}:interface:, API ${techDefinition(api).label}:api:, base de données ${techDefinition(database).label}:database:`;
  });
  // #endregion
}

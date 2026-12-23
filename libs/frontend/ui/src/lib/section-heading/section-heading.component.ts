import { type InputSignal, ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Component SectionHeadingComponent
 * @class SectionHeadingComponent
 *
 * @description
 * Renders a projected section title as an `h2`, the one size every section of the site shares. A second
 * line is projected as a block in `text-fg-muted`.
 */
@Component({
  selector: 'ui-section-heading',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2
      class="font-display text-d1 text-balance text-fg @max-[768px]:text-d1-sm"
      [id]="headingId()"
    >
      <ng-content />
    </h2>
  `,
})
export class SectionHeadingComponent {
  // #region Properties
  /**
   * Property headingId
   * @readonly
   *
   * @description
   * Required id assigned to the rendered heading so page navigation can target this section.
   *
   * @type {InputSignal<string>}
   */
  public readonly headingId: InputSignal<string> = input.required<string>();
  // #endregion
}

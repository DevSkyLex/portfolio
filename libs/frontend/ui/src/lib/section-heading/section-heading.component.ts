import { type InputSignal, ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RevealDirective } from '@internal/ui/lib/reveal/reveal.directive';
import { TextRevealDirective } from '@internal/ui/lib/text-reveal/text-reveal.directive';

/**
 * Component SectionHeadingComponent
 * @class SectionHeadingComponent
 *
 * @description
 * Renders a projected section title as an `h2`, the one size every section of the site shares, and the text that
 * introduces the section, if any. The letters of the title come up from behind their line, once (D60).
 */
@Component({
  selector: 'ui-section-heading',
  imports: [RevealDirective, TextRevealDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2
      class="font-display text-d1 text-balance text-fg @max-[48rem]:text-d1-sm"
      uiTextReveal="letters"
      [id]="headingId()"
    >
      <ng-content />
    </h2>
    @if (intro(); as text) {
      <p
        class="mt-3 max-w-measure rise text-body text-pretty wrap-break-word text-fg-muted"
        uiReveal
      >
        {{ text }}
      </p>
    }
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

  /**
   * Property intro
   * @readonly
   *
   * @description
   * Paragraph under the title; `null` or an empty text renders nothing.
   *
   * @type {InputSignal<string | null>}
   */
  public readonly intro: InputSignal<string | null> = input<string | null>(null);
  // #endregion
}

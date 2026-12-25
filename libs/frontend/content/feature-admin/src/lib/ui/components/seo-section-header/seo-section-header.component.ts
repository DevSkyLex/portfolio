import { ChangeDetectionStrategy, Component, input, type InputSignal } from '@angular/core';

/**
 * Component SeoSectionHeaderComponent
 * @class SeoSectionHeaderComponent
 *
 * @description
 * Heading of the figures and charts that open a « Tableau de bord » tab, above their cards (D51): its title, which
 * names the section for assistive technologies (`id`, referenced by the section's `aria-labelledby`), and one factual
 * line: what it shows, or the period its figures are compared with. A report held by one card takes the card's own
 * header instead.
 */
@Component({
  selector: 'content-seo-section-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col gap-1',
  },
  template: `
    <h2 class="text-base/6 font-semibold text-fg" [id]="headingId()">{{ heading() }}</h2>
    <p class="max-w-[72ch] text-small text-pretty text-fg-muted">{{ description() }}</p>
  `,
})
export class SeoSectionHeaderComponent {
  // #region Properties
  /** Title of the section. */
  public readonly heading: InputSignal<string> = input.required<string>();

  /** What the section shows, or the period compared, in one sentence. */
  public readonly description: InputSignal<string> = input.required<string>();

  /** Id of the title, referenced by the section's `aria-labelledby`. */
  public readonly headingId: InputSignal<string> = input.required<string>();
  // #endregion
}

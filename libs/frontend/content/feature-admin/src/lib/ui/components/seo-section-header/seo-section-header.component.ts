import { ChangeDetectionStrategy, Component, input, type InputSignal } from '@angular/core';

/**
 * Component SeoSectionHeaderComponent
 * @class SeoSectionHeaderComponent
 *
 * @description
 * Heading of a section of a « Tableau de bord » tab (D51): its title, which names the section for
 * assistive technologies (`id`, referenced by the section's `aria-labelledby`), and one factual line
 * above the section's cards: what it shows, or the period its figures are compared with.
 */
@Component({
  selector: 'content-seo-section-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col gap-1',
  },
  template: `
    <h2 class="text-[14px]/5 font-semibold text-fg" [id]="headingId()">{{ heading() }}</h2>
    <p class="max-w-[80ch] text-[13px]/5 text-fg-muted">{{ description() }}</p>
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

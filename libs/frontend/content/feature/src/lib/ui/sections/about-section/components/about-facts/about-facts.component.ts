import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';
import { KeyComponent, RevealDirective } from '@vfortin/ui';
import { factIcon } from '@internal/content-web-feature/lib/ui/sections/about-section/utils/fact-icon/fact-icon.utils';

/** Fact of the profile, as the owner typed it. */
type Fact = Readonly<Record<'label' | 'value', string>>;

/**
 * Component AboutFactsComponent
 * @class AboutFactsComponent
 *
 * @description
 * What a recruiter looks for first, one line for each fact of the profile (D59): its icon on a keycap, the object of the first
 * screen and of the journey, the value in full ink, then its label. A screen reader says the label first.
 */
@Component({
  selector: 'content-about-facts',
  imports: [KeyComponent, RevealDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <dl class="flex flex-col gap-5" uiReveal>
      @for (fact of rows(); track $index) {
        <div
          class="relative flex min-h-12.5 rise flex-col justify-center ps-16.5"
          [style.--rise-step]="$index"
        >
          <dt class="order-2 text-[0.9375rem]/6 wrap-break-word text-fg-muted">
            <ui-key class="absolute top-0 left-0" [icon]="fact.icon" />
            {{ fact.label }}
          </dt>
          <dd class="text-body font-medium text-pretty wrap-break-word text-fg">
            {{ fact.value }}
          </dd>
        </div>
      }
    </dl>
  `,
})
export class AboutFactsComponent {
  // #region Properties
  public readonly facts: InputSignal<readonly Fact[]> = input.required<readonly Fact[]>();

  protected readonly rows: Signal<readonly (Fact & { readonly icon: string })[]> = computed<
    readonly (Fact & { readonly icon: string })[]
  >((): readonly (Fact & { readonly icon: string })[] =>
    this.facts().map(({ label, value }: Fact): Fact & { readonly icon: string } => ({
      label,
      value,
      icon: factIcon(label),
    })),
  );
  // #endregion
}

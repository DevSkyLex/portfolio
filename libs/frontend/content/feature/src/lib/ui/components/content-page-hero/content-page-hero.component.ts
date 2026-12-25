import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';
import { bindPunctuation } from '@vfortin/ui';
import { BackLinkComponent } from '@internal/content-web-feature/lib/ui/components/back-link/back-link.component';

/**
 * Shared public heading of the list pages: the way back, the title, then what it projects.
 * The title starts at the height of the home page's and keeps the same space under it.
 */
@Component({
  selector: 'content-page-hero',
  imports: [BackLinkComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <section class="wrap pt-10 pb-16 @max-[48rem]/page:pt-3 @max-[48rem]/page:pb-12">
      <content-back-link [link]="backLink()" [label]="backLabel()" />
      <header
        class="mt-7 flex flex-col items-start gap-7 @max-[48rem]/page:mt-4 @max-[48rem]/page:gap-5"
      >
        <!-- As wide as the page when the owner wrote it: its longest word stays whole on a phone, or breaks. -->
        <h1
          class="max-w-[18ch] animate-arrive font-display text-hero text-balance text-fg motion-reduce:animate-none @max-[48rem]/page:text-hero-sm"
          [class]="
            ownerTitle() === null
              ? ''
              : 'w-full wrap-break-word @max-[48rem]/page:text-[length:min(var(--text-hero-sm),(100cqw-48px)/9.3)]/[1.15]'
          "
        >
          {{ heading() }}
        </h1>
        <ng-content />
      </header>
    </section>
  `,
})
export class ContentPageHeroComponent {
  // #region Properties
  public readonly title: InputSignal<string> = input.required<string>();

  /** Title that the owner wrote in place of the one of the site, which `null` keeps. */
  public readonly ownerTitle: InputSignal<string | null> = input<string | null>(null);

  public readonly backLink: InputSignal<string> = input.required<string>();

  public readonly backLabel: InputSignal<string> = input.required<string>();

  protected readonly heading: Signal<string> = computed<string>((): string =>
    bindPunctuation(this.ownerTitle() ?? this.title()),
  );
  // #endregion
}

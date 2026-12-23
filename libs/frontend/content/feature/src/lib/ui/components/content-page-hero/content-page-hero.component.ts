import { ChangeDetectionStrategy, Component, input, type InputSignal } from '@angular/core';
import type { Params } from '@angular/router';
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
    <section class="wrap pt-10 pb-16 @max-[768px]/page:pt-3 @max-[768px]/page:pb-12">
      <content-back-link
        [link]="backLink()"
        [queryParams]="backQueryParams()"
        [label]="backLabel()"
      />
      <header
        class="mt-7 flex flex-col items-start gap-7 @max-[768px]/page:mt-4 @max-[768px]/page:gap-5"
      >
        <h1
          class="max-w-[18ch] font-display text-hero text-balance text-fg @max-[768px]/page:text-hero-sm"
        >
          {{ title() }}
        </h1>
        <ng-content />
      </header>
    </section>
  `,
})
export class ContentPageHeroComponent {
  // #region Properties
  public readonly title: InputSignal<string> = input.required<string>();

  public readonly backLink: InputSignal<string> = input.required<string>();

  public readonly backQueryParams: InputSignal<Params | null> = input<Params | null>(null);

  public readonly backLabel: InputSignal<string> = input.required<string>();
  // #endregion
}

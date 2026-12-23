import { ChangeDetectionStrategy, Component, computed, inject, type Signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowRight } from '@ng-icons/lucide';
import { SiteContentService } from '@vfortin/content-web-data-access';
import { ButtonDirective, SectionHeadingComponent } from '@vfortin/ui';
import { FaqListComponent } from '@internal/content-web-feature/lib/ui/components/faq-list/faq-list.component';
import { bindPunctuation } from '@internal/content-web-feature/lib/ui/utils/bind-punctuation/bind-punctuation.utils';

/** Questions shown on the home page; the others are on the FAQ page. */
const SHOWN: number = 3;

/**
 * Component FaqSectionComponent
 * @class FaqSectionComponent
 *
 * @description
 * First questions of the FAQ on the home page, then the way to all of them when there are more. The answers are in the
 * prerendered HTML; the code of the accordion stays in the chunk of the FAQ page and loads on approach
 * (`hydrate on viewport` alone: a client trigger would replace the prerendered list, D22).
 */
@Component({
  selector: 'content-faq-section',
  imports: [ButtonDirective, FaqListComponent, NgIcon, RouterLink, SectionHeadingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="@container scroll-mt-(--section-anchor) pt-section"
      id="faq"
      aria-labelledby="faq-title"
    >
      <div
        class="wrap grid grid-cols-1 items-start gap-x-12 gap-y-7 @min-[960px]:grid-cols-[5fr_7fr] @min-[960px]:grid-rows-[auto_1fr]"
      >
        <ui-section-heading headingId="faq-title" i18n="@@section.faq"
          >Questions fréquentes</ui-section-heading
        >
        <div
          class="min-w-0 @min-[960px]:col-start-2 @min-[960px]:row-span-2 @min-[960px]:row-start-1"
        >
          @defer (hydrate on viewport) {
            <content-faq-list [entries]="entries()" [headingLevel]="3" />
          } @placeholder {
            <!--
              For a visit that starts on another page: the questions in the lines of the list, so that the
              contact, below, does not move when the list arrives. Never the scroll anchor of the browser,
              which would lose it with the placeholder and move the page.
            -->
            <div class="border-t border-border [overflow-anchor:none]">
              @for (entry of entries(); track entry.id) {
                <p
                  class="border-b border-border py-[21px] pr-7.5 font-display text-[19px]/7 font-[560] tracking-[-0.015em] text-balance text-fg"
                >
                  {{ bind(entry.question) }}
                </p>
              }
            </div>
          }
        </div>
        @if (hasMore()) {
          <a class="justify-self-start" uiBtn variant="secondary" routerLink="/faq">
            <ng-container i18n="@@faq.more">Toutes les questions</ng-container>
            <ng-icon [svg]="arrow" size="18" strokeWidth="1.75" aria-hidden="true" />
          </a>
        }
      </div>
    </section>
  `,
})
export class FaqSectionComponent {
  // #region Properties
  private readonly content: SiteContentService = inject<SiteContentService>(SiteContentService);

  protected readonly entries: Signal<ReturnType<SiteContentService['faq']>> = computed<
    ReturnType<SiteContentService['faq']>
  >((): ReturnType<SiteContentService['faq']> => this.content.faq().slice(0, SHOWN));

  /** Whether the FAQ page holds a question this section does not show. */
  protected readonly hasMore: Signal<boolean> = computed<boolean>(
    (): boolean => this.content.faq().length > SHOWN,
  );

  protected readonly bind: typeof bindPunctuation = bindPunctuation;

  protected readonly arrow: string = lucideArrowRight;
  // #endregion
}

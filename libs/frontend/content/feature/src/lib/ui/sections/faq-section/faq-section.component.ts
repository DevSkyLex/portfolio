import { ChangeDetectionStrategy, Component, computed, inject, type Signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowRight } from '@ng-icons/lucide';
import { SiteContentService, SiteCopyService } from '@vfortin/content-web-data-access';
import {
  ButtonDirective,
  RevealDirective,
  SectionHeadingComponent,
  TileDirective,
  bindPunctuation,
} from '@vfortin/ui';
import { FaqListComponent } from '@internal/content-web-feature/lib/ui/components/faq-list/faq-list.component';
import { OWNER_LABEL } from '@internal/content-web-feature/lib/ui/sections/constants/owner-label.constants';
import { OWNER_TITLE } from '@internal/content-web-feature/lib/ui/sections/constants/owner-title.constants';
import { sectionTexts } from '@internal/content-web-feature/lib/ui/sections/utils/owner-texts/owner-texts.utils';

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
  imports: [
    ButtonDirective,
    FaqListComponent,
    NgIcon,
    RevealDirective,
    RouterLink,
    SectionHeadingComponent,
    TileDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="@container scroll-mt-(--section-anchor) pt-section"
      id="faq"
      aria-labelledby="faq-title"
    >
      <div
        class="wrap grid grid-cols-1 items-start gap-x-12 gap-y-7 @min-[60rem]:grid-cols-[5fr_7fr] @min-[60rem]:grid-rows-[auto_1fr]"
      >
        <ui-section-heading
          headingId="faq-title"
          [class]="texts().title === null ? '' : ownerTitle"
          [intro]="texts().intro"
          >{{ texts().title ?? title }}</ui-section-heading
        >
        <div
          class="min-w-0 rise px-9 py-3 [--rise-turn:2deg] [--rise-y:88px] @max-[35rem]:px-5 @max-[35rem]:py-2 @min-[60rem]:col-start-2 @min-[60rem]:row-span-2 @min-[60rem]:row-start-1"
          uiReveal
          uiTile
        >
          @defer (hydrate on viewport) {
            <content-faq-list [entries]="entries()" [headingLevel]="3" />
          } @placeholder {
            <!--
              For a visit that starts on another page: the questions in the lines of the list, so that the
              contact, below, does not move when the list arrives. Never the scroll anchor of the browser,
              which would lose it with the placeholder and move the page.
            -->
            <div class="[overflow-anchor:none]">
              @for (entry of entries(); track entry.id) {
                <p
                  class="border-b border-border-control py-[21px] pr-7.5 font-display text-[1.1875rem]/7 font-[560] tracking-[-0.015em] text-balance text-fg last:border-b-0"
                >
                  {{ bind(entry.question) }}
                </p>
              }
            </div>
          }
        </div>
        @if (hasMore()) {
          <div class="rise justify-self-start [--rise-turn:10deg] [--rise-y:150%]" uiReveal>
            <a
              uiBtn
              variant="secondary"
              routerLink="/faq"
              [class]="texts().link === null ? '' : ownerLabel"
            >
              <ng-container>{{ texts().link ?? more }}</ng-container>
              <ng-icon [svg]="arrow" size="18" strokeWidth="1.75" aria-hidden="true" />
            </a>
          </div>
        }
      </div>
    </section>
  `,
})
export class FaqSectionComponent {
  // #region Properties
  private readonly content: SiteContentService = inject<SiteContentService>(SiteContentService);

  private readonly copy: SiteCopyService = inject<SiteCopyService>(SiteCopyService);

  protected readonly texts: Signal<ReturnType<typeof sectionTexts>> = computed<
    ReturnType<typeof sectionTexts>
  >((): ReturnType<typeof sectionTexts> => sectionTexts(this.copy, 'faq'));

  /** Title of the site, which the one of the owner replaces. */
  protected readonly title: string = $localize`:@@section.faq:Questions fréquentes`;

  /** Label of the link of the site, which the one of the owner replaces. */
  protected readonly more: string = $localize`:@@faq.more:Toutes les questions`;

  protected readonly ownerTitle: string = OWNER_TITLE;

  protected readonly ownerLabel: string = OWNER_LABEL;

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

import { ChangeDetectionStrategy, Component, computed, inject, type Signal } from '@angular/core';
import { SiteContentService, SiteCopyService } from '@vfortin/content-web-data-access';
import { stackLayers } from '@vfortin/content-web-ui';
import {
  RevealDirective,
  SectionHeadingComponent,
  TextRevealDirective,
  bindPunctuation,
} from '@vfortin/ui';
import { AboutDrawingComponent } from '@internal/content-web-feature/lib/ui/sections/about-section/components/about-drawing/about-drawing.component';
import { AboutFactsComponent } from '@internal/content-web-feature/lib/ui/sections/about-section/components/about-facts/about-facts.component';
import { splitLeadSentence } from '@internal/content-web-feature/lib/ui/sections/about-section/utils/lead-sentence/lead-sentence.utils';
import { OWNER_TITLE } from '@internal/content-web-feature/lib/ui/sections/constants/owner-title.constants';
import { homeTechnologies } from '@internal/content-web-feature/lib/ui/sections/utils/home-technologies/home-technologies.utils';
import { sectionTexts } from '@internal/content-web-feature/lib/ui/sections/utils/owner-texts/owner-texts.utils';

/**
 * Component AboutSectionComponent
 * @class AboutSectionComponent
 *
 * @description
 * Who the owner is, in the words of the profile: the statement in large type, whose first sentence takes
 * the full ink, then the longer text and the facts, all in one column, beside a drawing of the three
 * layers of an application (D59). The administration requires both texts, so the facts decide whether the section
 * exists: without one it does not render. The drawing is optional: without a technology for each layer, the
 * facts take its place.
 */
@Component({
  selector: 'content-about-section',
  imports: [
    AboutDrawingComponent,
    AboutFactsComponent,
    RevealDirective,
    SectionHeadingComponent,
    TextRevealDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="@container scroll-mt-(--section-anchor) pt-section"
      id="about"
      aria-labelledby="about-title"
    >
      <div
        class="wrap grid grid-cols-1 gap-x-12 gap-y-10 @min-[43.75rem]:grid-cols-2 @min-[60rem]:grid-cols-[5fr_7fr]"
      >
        <div class="min-w-0">
          <ui-section-heading
            class="block"
            headingId="about-title"
            [class]="texts().title === null ? '' : ownerTitle"
            [intro]="texts().intro"
            >{{ texts().title ?? title }}</ui-section-heading
          >
          <p
            class="mt-10 font-display text-d2 text-balance wrap-break-word text-fg @max-[68.75rem]:text-d2-sm @max-[48rem]:mt-7"
            uiTextReveal="words"
          >
            {{ statement().lead }}
            @if (statement().rest; as rest) {
              <span class="text-fg-muted">{{ rest }}</span>
            }
          </p>
          <!-- Bound as text: the line breaks the owner typed are kept, those of the template are not. -->
          <p
            class="mt-6 max-w-[34em] rise text-body text-pretty wrap-break-word whitespace-pre-line text-fg-muted @max-[48rem]:mt-5"
            uiReveal
            [textContent]="lead()"
          ></p>
          @if (drawing()) {
            <content-about-facts class="mt-9" [facts]="facts()" />
          }
        </div>
        @if (drawing(); as layers) {
          <!-- Stays in view beside a longer text, in the proportions of the drawing: it may arrive later. -->
          <div
            class="aspect-[1077/1150] w-full max-w-[560px] self-start @max-[43.75rem]:max-w-[420px] @min-[43.75rem]:sticky @min-[43.75rem]:top-24 @min-[60rem]:justify-self-end"
          >
            @defer (hydrate on viewport({ rootMargin: '400px 0px' })) {
              <content-about-drawing [layers]="layers" />
            }
          </div>
        } @else {
          <content-about-facts class="self-start" [facts]="facts()" />
        }
      </div>
    </section>
  `,
})
export class AboutSectionComponent {
  // #region Properties
  private readonly content: SiteContentService = inject<SiteContentService>(SiteContentService);

  private readonly copy: SiteCopyService = inject<SiteCopyService>(SiteCopyService);

  protected readonly texts: Signal<ReturnType<typeof sectionTexts>> = computed<
    ReturnType<typeof sectionTexts>
  >((): ReturnType<typeof sectionTexts> => sectionTexts(this.copy, 'about'));

  /** Title of the site, which the one of the owner replaces. */
  protected readonly title: string = $localize`:@@section.about:À propos`;

  protected readonly ownerTitle: string = OWNER_TITLE;

  /** Statement of the profile, its first sentence apart. */
  protected readonly statement: Signal<ReturnType<typeof splitLeadSentence>> = computed<
    ReturnType<typeof splitLeadSentence>
  >((): ReturnType<typeof splitLeadSentence> =>
    splitLeadSentence(bindPunctuation(this.content.profile().aboutStatement)),
  );

  /** Longer text of the profile. */
  protected readonly lead: Signal<string> = computed<string>((): string =>
    bindPunctuation(this.content.profile().aboutLead),
  );

  protected readonly facts: Signal<ReturnType<SiteContentService['profile']>['facts']> = computed<
    ReturnType<SiteContentService['profile']>['facts']
  >((): ReturnType<SiteContentService['profile']>['facts'] => this.content.profile().facts);

  /** Technologies of the drawing, `null` when a layer has none. */
  protected readonly drawing: Signal<ReturnType<typeof stackLayers>> = computed<
    ReturnType<typeof stackLayers>
  >((): ReturnType<typeof stackLayers> => stackLayers(homeTechnologies(this.content)));
  // #endregion
}

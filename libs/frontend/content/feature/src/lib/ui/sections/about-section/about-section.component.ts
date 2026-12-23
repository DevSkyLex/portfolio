import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, type Signal } from '@angular/core';
import { SiteContentService } from '@vfortin/content-web-data-access';
import { StackLayersComponent, stackLayers } from '@vfortin/content-web-ui';
import { SectionHeadingComponent } from '@vfortin/ui';
import { splitLeadSentence } from '@internal/content-web-feature/lib/ui/sections/about-section/utils/lead-sentence/lead-sentence.utils';
import { homeTechnologies } from '@internal/content-web-feature/lib/ui/sections/utils/home-technologies/home-technologies.utils';
import { bindPunctuation } from '@internal/content-web-feature/lib/ui/utils/bind-punctuation/bind-punctuation.utils';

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
  imports: [NgTemplateOutlet, SectionHeadingComponent, StackLayersComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="@container scroll-mt-(--section-anchor) pt-section"
      id="about"
      aria-labelledby="about-title"
    >
      <div
        class="wrap grid grid-cols-1 gap-x-12 gap-y-10 @min-[700px]:grid-cols-2 @min-[960px]:grid-cols-[5fr_7fr]"
      >
        <div class="min-w-0">
          <ui-section-heading class="block" headingId="about-title" i18n="@@section.about"
            >À propos</ui-section-heading
          >
          <p
            class="mt-10 font-display text-d2 text-balance wrap-break-word text-fg @max-[1100px]:text-d2-sm @max-[768px]:mt-7"
          >
            {{ statement().lead }}
            @if (statement().rest; as rest) {
              <span class="text-fg-muted">{{ rest }}</span>
            }
          </p>
          <!-- Bound as text: the line breaks the owner typed are kept, those of the template are not. -->
          <p
            class="mt-6 max-w-[34em] text-body text-pretty wrap-break-word whitespace-pre-line text-fg-muted @max-[768px]:mt-5"
            [textContent]="lead()"
          ></p>
          @if (drawing()) {
            <ng-container [ngTemplateOutlet]="factList" />
          }
        </div>
        @if (drawing(); as layers) {
          <!-- Stays in view beside a longer text. -->
          <content-stack-layers
            class="w-full max-w-[560px] self-start @max-[700px]:max-w-[420px] @min-[700px]:sticky @min-[700px]:top-24 @min-[960px]:justify-self-end"
            [layers]="layers"
          />
        } @else {
          <ng-container [ngTemplateOutlet]="factList" />
        }
      </div>
      <ng-template #factList>
        <dl class="self-start border-b border-border" [class.mt-8]="drawing()">
          @for (fact of facts(); track $index) {
            <div
              class="grid grid-cols-[130px_minmax(0,1fr)] content-start gap-x-4 border-t border-border py-3 @max-[360px]:grid-cols-1"
            >
              <dt class="text-[15px]/7 wrap-break-word text-fg-muted">{{ fact.label }}</dt>
              <dd class="text-body font-medium wrap-break-word text-fg">{{ fact.value }}</dd>
            </div>
          }
        </dl>
      </ng-template>
    </section>
  `,
})
export class AboutSectionComponent {
  // #region Properties
  private readonly content: SiteContentService = inject<SiteContentService>(SiteContentService);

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

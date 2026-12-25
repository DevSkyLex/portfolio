import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, type Signal } from '@angular/core';
import { SiteContentService, SiteCopyService } from '@vfortin/content-web-data-access';
import { TimelineComponent } from '@vfortin/content-web-ui';
import {
  ButtonDirective,
  RevealDirective,
  SectionHeadingComponent,
  bindPunctuation,
} from '@vfortin/ui';
import { OWNER_TITLE_ASIDE } from '@internal/content-web-feature/lib/ui/sections/constants/owner-title.constants';
import { TALL_HEADING } from '@internal/content-web-feature/lib/ui/sections/constants/tall-heading.constants';
import { sectionTexts } from '@internal/content-web-feature/lib/ui/sections/utils/owner-texts/owner-texts.utils';

/** Steps as the content service gives them. */
type Steps = ReturnType<SiteContentService['timeline']>;

/**
 * Component JourneySectionComponent
 * @class JourneySectionComponent
 *
 * @description
 * Education and experience of the home page, the title above their graph; the section exists only once a step is published.
 * The CV of the owner, if any, is on the right of the title.
 */
@Component({
  selector: 'content-journey-section',
  imports: [
    ButtonDirective,
    NgTemplateOutlet,
    RevealDirective,
    SectionHeadingComponent,
    TimelineComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="@container scroll-mt-(--section-anchor) pt-section"
      id="journey"
      aria-labelledby="journey-title"
    >
      <div class="wrap flex flex-col gap-10 @max-[48rem]:gap-7">
        <ng-template #heading>
          <ui-section-heading
            class="block"
            headingId="journey-title"
            [class]="written() ? ownerTitle : ''"
            [intro]="texts().intro"
            >{{ texts().title ?? title }}</ui-section-heading
          >
        </ng-template>
        @if (content.cv(); as cv) {
          <div
            class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3"
            [class]="written() ? tall.row : ''"
          >
            <ng-container [ngTemplateOutlet]="heading" />
            <div
              class="rise [--rise-turn:10deg] [--rise-y:150%]"
              [class]="written() ? tall.aside : ''"
              uiReveal
            >
              <a uiBtn variant="secondary" [href]="cv.href" [attr.aria-label]="cv.name">{{
                cv.label
              }}</a>
            </div>
          </div>
        } @else {
          <ng-container [ngTemplateOutlet]="heading" />
        }
        <content-timeline
          [steps]="steps()"
          i18n-educationLabel="@@timeline.education"
          educationLabel="Formation"
          i18n-experienceLabel="@@timeline.experience"
          experienceLabel="Expérience"
          i18n-todayLabel="@@timeline.today"
          todayLabel="Aujourd’hui"
          [today]="today()"
        />
      </div>
    </section>
  `,
})
export class JourneySectionComponent {
  // #region Properties
  protected readonly content: SiteContentService = inject<SiteContentService>(SiteContentService);

  private readonly copy: SiteCopyService = inject<SiteCopyService>(SiteCopyService);

  protected readonly texts: Signal<ReturnType<typeof sectionTexts>> = computed<
    ReturnType<typeof sectionTexts>
  >((): ReturnType<typeof sectionTexts> => sectionTexts(this.copy, 'journey'));

  /** Title of the site, which the one of the owner replaces. */
  protected readonly title: string = $localize`:@@section.timeline:Parcours`;

  /** Whether the owner wrote the title or an introduction: either may take several lines beside the CV. */
  protected readonly written: Signal<boolean> = computed<boolean>(
    (): boolean => this.texts().title !== null || this.texts().intro !== null,
  );

  /** Words of the owner for the top of the graph. */
  protected readonly today: Signal<string | null> = computed<string | null>((): string | null =>
    bindPunctuation(this.copy.text('timeline.today')),
  );

  protected readonly ownerTitle: string = OWNER_TITLE_ASIDE;

  protected readonly tall: typeof TALL_HEADING = TALL_HEADING;

  protected readonly steps: Signal<Steps> = computed<Steps>((): Steps =>
    this.content.timeline().map((step: Steps[number]): Steps[number] => ({
      ...step,
      description: bindPunctuation(step.description),
    })),
  );
  // #endregion
}

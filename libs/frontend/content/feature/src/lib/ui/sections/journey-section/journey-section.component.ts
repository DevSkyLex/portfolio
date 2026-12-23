import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { SiteContentService } from '@vfortin/content-web-data-access';
import { TimelineComponent } from '@vfortin/content-web-ui';
import { SectionHeadingComponent } from '@vfortin/ui';

/**
 * Component JourneySectionComponent
 * @class JourneySectionComponent
 *
 * @description
 * Education and experience of the home page; the section exists only once a step is published.
 */
@Component({
  selector: 'content-journey-section',
  imports: [SectionHeadingComponent, TimelineComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="@container scroll-mt-(--section-anchor) pt-section"
      id="journey"
      aria-labelledby="journey-title"
    >
      <div
        class="wrap grid grid-cols-[5fr_7fr] gap-x-12 gap-y-10 @max-[960px]:grid-cols-1 @max-[768px]:gap-y-7"
      >
        <ui-section-heading headingId="journey-title" i18n="@@section.timeline"
          >Parcours</ui-section-heading
        >
        <content-timeline
          [steps]="content.timeline()"
          i18n-educationLabel="@@timeline.education"
          educationLabel="Formation"
          i18n-experienceLabel="@@timeline.experience"
          experienceLabel="Expérience"
        />
      </div>
    </section>
  `,
})
export class JourneySectionComponent {
  // #region Properties
  protected readonly content: SiteContentService = inject<SiteContentService>(SiteContentService);
  // #endregion
}

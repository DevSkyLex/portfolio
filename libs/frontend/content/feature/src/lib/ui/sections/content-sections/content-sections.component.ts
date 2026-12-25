import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { SiteContentService, SiteSectionsService } from '@vfortin/content-web-data-access';
import { AboutSectionComponent } from '@internal/content-web-feature/lib/ui/sections/about-section/about-section.component';
import { FaqSectionComponent } from '@internal/content-web-feature/lib/ui/sections/faq-section/faq-section.component';
import { JourneySectionComponent } from '@internal/content-web-feature/lib/ui/sections/journey-section/journey-section.component';
import { ProjectsSectionComponent } from '@internal/content-web-feature/lib/ui/sections/projects-section/projects-section.component';
import { SkillsSectionComponent } from '@internal/content-web-feature/lib/ui/sections/skills-section/skills-section.component';

/**
 * Component ContentSectionsComponent
 * @class ContentSectionsComponent
 *
 * @description
 * Composes the sections of the home page from `SiteSectionsService`, the list that the site navigation follows too: the
 * order of the owner (D61), without the sections they hide or that have no content.
 */
@Component({
  selector: 'content-sections',
  imports: [
    AboutSectionComponent,
    FaqSectionComponent,
    JourneySectionComponent,
    ProjectsSectionComponent,
    SkillsSectionComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (section of sections.optional(); track section) {
      @switch (section) {
        @case ('projects') {
          <content-projects-section />
        }
        @case ('skills') {
          <content-skills-section />
        }
        @case ('about') {
          <content-about-section />
        }
        @case ('journey') {
          <content-journey-section />
        }
        @case ('faq') {
          <content-faq-section />
        }
      }
    }
  `,
})
export class ContentSectionsComponent {
  // #region Properties
  protected readonly sections: SiteSectionsService =
    inject<SiteSectionsService>(SiteSectionsService);
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Has the snapshot read, which publishes the sections.
   */
  public constructor() {
    inject<SiteContentService>(SiteContentService);
  }
  // #endregion
}

import { ChangeDetectionStrategy, Component, computed, inject, type Signal } from '@angular/core';
import { SiteContentService } from '@vfortin/content-web-data-access';
import { AboutSectionComponent } from '@internal/content-web-feature/lib/ui/sections/about-section/about-section.component';
import { FaqSectionComponent } from '@internal/content-web-feature/lib/ui/sections/faq-section/faq-section.component';
import { JourneySectionComponent } from '@internal/content-web-feature/lib/ui/sections/journey-section/journey-section.component';
import { ProjectsSectionComponent } from '@internal/content-web-feature/lib/ui/sections/projects-section/projects-section.component';
import { SkillsSectionComponent } from '@internal/content-web-feature/lib/ui/sections/skills-section/skills-section.component';
import { homeTechnologies } from '@internal/content-web-feature/lib/ui/sections/utils/home-technologies/home-technologies.utils';

/**
 * Component ContentSectionsComponent
 * @class ContentSectionsComponent
 *
 * @description
 * Composes the home page sections in their public order, the one of the site navigation: what was built,
 * what the owner does, who they are, their journey, the first questions. A section without content does not
 * render, under the same condition that leaves it out of `SiteSectionsService`.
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
    @if (content.projects().length > 0) {
      <content-projects-section />
    }
    @if (hasTechnologies()) {
      <content-skills-section />
    }
    @if (content.profile().facts.length > 0) {
      <content-about-section />
    }
    @if (content.timeline().length > 0) {
      <content-journey-section />
    }
    @if (content.faq().length > 0) {
      <content-faq-section />
    }
  `,
})
export class ContentSectionsComponent {
  // #region Properties
  protected readonly content: SiteContentService = inject<SiteContentService>(SiteContentService);

  protected readonly hasTechnologies: Signal<boolean> = computed<boolean>(
    (): boolean => homeTechnologies(this.content).length > 0,
  );
  // #endregion
}

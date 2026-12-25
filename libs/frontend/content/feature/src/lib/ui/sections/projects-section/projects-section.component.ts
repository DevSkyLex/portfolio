import { ChangeDetectionStrategy, Component, computed, inject, type Signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowRight } from '@ng-icons/lucide';
import { SiteContentService, SiteCopyService } from '@vfortin/content-web-data-access';
import { ProjectCardComponent } from '@vfortin/content-web-ui';
import { ButtonDirective, RevealDirective, SectionHeadingComponent } from '@vfortin/ui';
import { OWNER_LABEL } from '@internal/content-web-feature/lib/ui/sections/constants/owner-label.constants';
import { OWNER_TITLE_ASIDE } from '@internal/content-web-feature/lib/ui/sections/constants/owner-title.constants';
import { TALL_HEADING } from '@internal/content-web-feature/lib/ui/sections/constants/tall-heading.constants';
import { homeProjects } from '@internal/content-web-feature/lib/ui/sections/utils/home-projects/home-projects.utils';
import { sectionTexts } from '@internal/content-web-feature/lib/ui/sections/utils/owner-texts/owner-texts.utils';

/** Projects shown on the home page, the featured one included. */
const SHOWN: number = 4;

/**
 * Component ProjectsSectionComponent
 * @class ProjectsSectionComponent
 *
 * @description
 * The featured project on the whole column, its texts beside its picture, then the latest ones by two, a
 * last one alone laid out like the first (D59).
 */
@Component({
  selector: 'content-projects-section',
  imports: [
    ButtonDirective,
    NgIcon,
    ProjectCardComponent,
    RevealDirective,
    RouterLink,
    SectionHeadingComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './projects-section.component.html',
})
export class ProjectsSectionComponent {
  // #region Properties
  protected readonly content: SiteContentService = inject<SiteContentService>(SiteContentService);

  private readonly copy: SiteCopyService = inject<SiteCopyService>(SiteCopyService);

  protected readonly texts: Signal<ReturnType<typeof sectionTexts>> = computed<
    ReturnType<typeof sectionTexts>
  >((): ReturnType<typeof sectionTexts> => sectionTexts(this.copy, 'projects'));

  /** Title of the site, which the one of the owner replaces. */
  protected readonly title: string = $localize`:@@section.projects:Projets`;

  /** Whether the owner wrote the title or an introduction: either may take several lines beside the link. */
  protected readonly written: Signal<boolean> = computed<boolean>(
    (): boolean => this.texts().title !== null || this.texts().intro !== null,
  );

  /** Label of the link of the site, which the one of the owner replaces. */
  protected readonly more: string = $localize`:@@projects.more:Tous les projets`;

  protected readonly ownerTitle: string = OWNER_TITLE_ASIDE;

  protected readonly ownerLabel: string = OWNER_LABEL;

  protected readonly tall: typeof TALL_HEADING = TALL_HEADING;

  protected readonly projects: Signal<ReturnType<typeof homeProjects>> = computed<
    ReturnType<typeof homeProjects>
  >((): ReturnType<typeof homeProjects> => homeProjects(this.content).slice(0, SHOWN));

  /** Whether the list of the projects, where the link leads, holds one this section does not show. */
  protected readonly hasMore: Signal<boolean> = computed<boolean>(
    (): boolean => this.content.projects().length > SHOWN,
  );

  protected readonly arrow: string = lucideArrowRight;
  // #endregion

  // #region Methods
  /** Whether the project at this index takes the whole column. */
  protected wide(index: number): boolean {
    return index === 0 || (index === this.projects().length - 1 && index % 2 === 1);
  }
  // #endregion
}

import { ChangeDetectionStrategy, Component, computed, inject, type Signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowRight } from '@ng-icons/lucide';
import { SiteContentService } from '@vfortin/content-web-data-access';
import { ProjectCardComponent } from '@vfortin/content-web-ui';
import { ButtonDirective, SectionHeadingComponent } from '@vfortin/ui';
import { homeProjects } from '@internal/content-web-feature/lib/ui/sections/utils/home-projects/home-projects.utils';

/** Projects shown on the home page, the featured one included. */
const SHOWN: number = 4;

/**
 * Component ProjectsSectionComponent
 * @class ProjectsSectionComponent
 *
 * @description
 * The featured project on the whole column, then the latest ones by two, a last one alone on the whole
 * column again (D59). It follows the hero, whose bottom padding makes the space above it.
 */
@Component({
  selector: 'content-projects-section',
  imports: [ButtonDirective, NgIcon, ProjectCardComponent, RouterLink, SectionHeadingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './projects-section.component.html',
})
export class ProjectsSectionComponent {
  // #region Properties
  protected readonly content: SiteContentService = inject<SiteContentService>(SiteContentService);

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

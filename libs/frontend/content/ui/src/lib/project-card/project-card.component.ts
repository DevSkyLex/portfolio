import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ProjectArticle } from '@vfortin/content-web-model';
import { ProjectCoverComponent } from '@internal/content-web-ui/lib/project-cover/project-cover.component';
import { TechListComponent } from '@internal/content-web-ui/lib/tech/components/tech-list/tech-list.component';
import { projectStack } from '@internal/content-web-ui/lib/tech/utils/project-techs/project-techs.utils';

/**
 * Component ProjectCardComponent
 * @class ProjectCardComponent
 *
 * @description
 * Publication of a list: its tile, then its title and platform, its summary and its main technologies.
 * The title is the only link and covers the card; the role and the period are on the case study.
 */
@Component({
  selector: 'content-project-card',
  imports: [ProjectCoverComponent, RouterLink, TechListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './project-card.component.html',
  host: { class: 'block' },
})
export class ProjectCardComponent {
  // #region Properties
  public readonly project: InputSignal<ProjectArticle> = input.required<ProjectArticle>();

  /** Router commands of the publication. */
  public readonly link: InputSignal<string | readonly unknown[]> = input.required<
    string | readonly unknown[]
  >();

  /** Card of the whole column rather than half of it. */
  public readonly wide: InputSignal<boolean> = input<boolean>(false);

  /** A case study by default; an article of the blog shows its category in place of a platform. */
  public readonly kind: InputSignal<'project' | 'article'> = input<'project' | 'article'>(
    'project',
  );

  /** Platform of a project or category of an article; empty when the publication leaves it out. */
  protected readonly support: Signal<string> = computed<string>((): string =>
    this.kind() === 'project'
      ? this.project().place
      : (this.project().taxonomy?.category.label ?? ''),
  );

  protected readonly stack: Signal<readonly string[]> = computed<readonly string[]>(
    (): readonly string[] => projectStack(this.project()),
  );
  // #endregion
}

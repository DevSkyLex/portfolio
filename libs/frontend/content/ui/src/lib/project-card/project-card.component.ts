import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  viewChild,
  type InputSignal,
  type Signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ProjectArticle } from '@vfortin/content-web-model';
import { bindPunctuation, followEdgeLight } from '@vfortin/ui';
import { ProjectCoverComponent } from '@internal/content-web-ui/lib/project-cover/project-cover.component';
import { TechListComponent } from '@internal/content-web-ui/lib/tech/components/tech-list/tech-list.component';
import { projectStack } from '@internal/content-web-ui/lib/tech/utils/project-techs/project-techs.utils';

/**
 * Component ProjectCardComponent
 * @class ProjectCardComponent
 *
 * @description
 * Publication of a list: its tile, then, under it or beside it, its title and platform, its summary and its main technologies.
 * The title is the only link and covers the card; the role and the period are on the case study. The light on the edge
 * of the tile follows the pointer over the whole card, and grows as it comes near.
 */
@Component({
  selector: 'content-project-card',
  imports: [ProjectCoverComponent, RouterLink, TechListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './project-card.component.html',
  // Tiles on the axis of the window, one under the other on a phone, open from one side then the other.
  host: { class: 'block [--side:-1] even:[--side:1]' },
})
export class ProjectCardComponent {
  // #region Properties
  public readonly project: InputSignal<ProjectArticle> = input.required<ProjectArticle>();

  /** Router commands of the publication. */
  public readonly link: InputSignal<string | readonly unknown[]> = input.required<
    string | readonly unknown[]
  >();

  /**
   * Card of the whole column rather than half of it: once the cards stand by two (768 px of the `page`
   * container), its texts stand beside its tile, which would otherwise fill the window.
   */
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

  protected readonly bind: typeof bindPunctuation = bindPunctuation;

  private readonly tile: Signal<ElementRef<HTMLElement>> = viewChild.required<
    ProjectCoverComponent,
    ElementRef<HTMLElement>
  >(ProjectCoverComponent, { read: ElementRef });
  // #endregion

  // #region Constructor
  public constructor() {
    followEdgeLight(
      inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
      (): HTMLElement => this.tile().nativeElement,
    );
  }
  // #endregion
}

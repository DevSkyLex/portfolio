import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
  output,
  type InputSignal,
  type InputSignalWithTransform,
  type OutputEmitterRef,
  type Signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { ButtonDirective } from '@vfortin/ui';
import { SEO_SEVERITY_LABELS } from '@internal/content-web-feature-admin/lib/constants/seo-dashboard-labels.constants';
import { SEO_SEVERITY_ICONS } from '@internal/content-web-feature-admin/lib/constants/seo-status-icons.constants';
import type { SeoTab } from '@internal/content-web-feature-admin/lib/models/seo-tab/seo-tab.type';
import type { SeoTask } from '@internal/content-web-feature-admin/lib/models/seo-task/seo-task.interface';

/**
 * Constant SHOWN_TASKS
 *
 * @description
 * Rows shown at most, so that the card stays level with its neighbours; the audit tab lists the rest.
 *
 * @type {number}
 */
const SHOWN_TASKS: number = 5;

/**
 * Component SeoTaskListComponent
 * @class SeoTaskListComponent
 *
 * @description
 * What the owner can fix, in the « À traiter » card of the overview: one row per problem, the most
 * serious first, with the icon of its severity (named for screen readers), the problem and the article
 * or source concerned. A row opens the editor of the article or asks the page for the tab of the source.
 * Without a problem, a sentence says so.
 */
@Component({
  selector: 'content-seo-task-list',
  imports: [ButtonDirective, NgIcon, NgTemplateOutlet, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  templateUrl: './seo-task-list.component.html',
})
export class SeoTaskListComponent {
  // #region Properties
  /**
   * Property tasks
   * @readonly
   *
   * @description
   * Every task, the most serious first.
   *
   * @type {InputSignal<readonly SeoTask[]>}
   */
  public readonly tasks: InputSignal<readonly SeoTask[]> = input.required<readonly SeoTask[]>();

  /**
   * Property published
   * @readonly
   *
   * @description
   * Whether an article is published: without any, the audit has nothing to check.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly published: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    true,
    { transform: booleanAttribute },
  );

  /**
   * Property tabRequested
   * @readonly
   *
   * @description
   * Tab to open: the one of a source, or the audit for the rows left out.
   *
   * @type {OutputEmitterRef<SeoTab>}
   */
  public readonly tabRequested: OutputEmitterRef<SeoTab> = output<SeoTab>();

  /**
   * Property shown
   * @readonly
   *
   * @description
   * Rows shown.
   *
   * @type {Signal<readonly SeoTask[]>}
   */
  protected readonly shown: Signal<readonly SeoTask[]> = computed<readonly SeoTask[]>(
    (): readonly SeoTask[] => this.tasks().slice(0, SHOWN_TASKS),
  );

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Icon of each severity.
   */
  protected readonly icons: typeof SEO_SEVERITY_ICONS = SEO_SEVERITY_ICONS;

  /**
   * Property labels
   * @readonly
   *
   * @description
   * Word of each severity, read with the icon.
   */
  protected readonly labels: typeof SEO_SEVERITY_LABELS = SEO_SEVERITY_LABELS;

  /**
   * Property rowClasses
   * @readonly
   *
   * @description
   * Classes shared by the link and the button rows.
   *
   * @type {string}
   */
  protected readonly rowClasses: string =
    'group flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xs text-start text-sm/5 outline-2 -outline-offset-2 outline-transparent focus-visible:outline-accent/55';
  // #endregion
}

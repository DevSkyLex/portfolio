import { ChangeDetectionStrategy, Component, input, type InputSignal } from '@angular/core';
import type { AdminProject } from '@vfortin/content-web-data-access/admin';
import { BadgeDirective, TooltipDirective } from '@vfortin/ui';

/**
 * Component ProjectStatusComponent
 * @class ProjectStatusComponent
 *
 * @description
 * Publication status of an article in the article table: « Publié » or « Brouillon » after a dot,
 * then « À compléter » while fields are missing, named in its tooltip (hover and keyboard focus). The
 * two texts share a line when there is room, else the warning goes under the status.
 */
@Component({
  selector: 'content-project-status',
  imports: [BadgeDirective, TooltipDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-w-0 flex-wrap items-center gap-x-2' },
  template: `
    @if (status() === 'published') {
      <span
        uiBadge
        dot
        variant="success"
        appearance="ghost"
        class="h-auto px-0 ps-0 text-[13px]/5 font-normal"
        i18n="@@admin.projects.status.published"
        >Publié</span
      >
    } @else {
      <span
        uiBadge
        dot
        variant="outline"
        appearance="ghost"
        class="h-auto px-0 ps-0 text-[13px]/5 font-normal"
        i18n="@@admin.projects.status.draft"
        >Brouillon</span
      >
    }
    @if (missing(); as fields) {
      <span
        data-slot="project-incomplete"
        class="cursor-help text-[12px]/4 whitespace-nowrap text-warning-ink outline-2 outline-offset-2 outline-transparent focus-visible:rounded-xs focus-visible:outline-accent/55"
        tabindex="0"
        [uiTooltip]="fields"
        i18n="@@admin.projects.completeness.incomplete"
        >À compléter</span
      >
    }
  `,
})
export class ProjectStatusComponent {
  // #region Properties
  /**
   * Property status
   * @readonly
   *
   * @description
   * Publication status.
   *
   * @type {InputSignal<AdminProject['status']>}
   */
  public readonly status: InputSignal<AdminProject['status']> =
    input.required<AdminProject['status']>();

  /**
   * Property missing
   * @readonly
   *
   * @description
   * Readable names of the fields to complete, shown in the tooltip; empty for a complete article.
   *
   * @type {InputSignal<string>}
   */
  public readonly missing: InputSignal<string> = input<string>('');
  // #endregion
}

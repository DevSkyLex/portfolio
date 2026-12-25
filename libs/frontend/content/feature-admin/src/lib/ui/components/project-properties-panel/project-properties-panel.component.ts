import {
  ChangeDetectionStrategy,
  Component,
  LOCALE_ID,
  computed,
  inject,
  input,
  type InputSignal,
  type Signal,
  type TemplateRef,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import type { AdminProject } from '@vfortin/content-web-data-access/admin';
import { BadgeDirective, SettingsDirective, SettingsSectionDirective } from '@vfortin/ui';
import { missingLabel } from '@internal/content-web-feature-admin/lib/utils/missing-label/missing-label.utils';
import { projectPublicPath } from '@internal/content-web-feature-admin/lib/utils/project-public-path/project-public-path.utils';

/**
 * Component ProjectPropertiesPanelComponent
 * @class ProjectPropertiesPanelComponent
 *
 * @description
 * Properties of the edited project (D36): the shared settings the project form hands over as a
 * template (cover, phone capture, period, site, home-page feature), still bound to that form, then the
 * facts as quiet label and value rows in a last section: public address, version and completeness, with
 * the readable names of the fields to complete. The host is the settings stack (`uiSettings`, whose
 * `size` the page sets), which draws the hairline between the settings and the facts. The page shows it
 * in the column beside the editor on wide screens and in a right sheet below 1180 px; the publication
 * status is in the page header. The completeness uses the list's terms ("Complet" / "N à compléter") and
 * the address, the public page in the admin's language, wraps.
 */
@Component({
  selector: 'content-project-properties-panel',
  imports: [BadgeDirective, NgTemplateOutlet, SettingsSectionDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [{ directive: SettingsDirective, inputs: ['size'] }],
  templateUrl: './project-properties-panel.component.html',
})
export class ProjectPropertiesPanelComponent {
  // #region Properties
  /**
   * Property project
   * @readonly
   *
   * @description
   * Project as last loaded or saved; `null` while it is being created, which shows the settings only.
   *
   * @type {InputSignal<AdminProject | null>}
   */
  public readonly project: InputSignal<AdminProject | null> = input.required<AdminProject | null>();

  /**
   * Property settings
   * @readonly
   *
   * @description
   * Shared settings of the project form, rendered above the facts; `null` before the form exists
   * or where another panel already shows them, so that their fields render once.
   *
   * @type {InputSignal<TemplateRef<unknown> | null>}
   */
  public readonly settings: InputSignal<TemplateRef<unknown> | null> =
    input<TemplateRef<unknown> | null>(null);

  /**
   * Property missing
   * @readonly
   *
   * @description
   * Readable names of the fields to complete before publication.
   *
   * @type {Signal<string[]>}
   */
  protected readonly missing: Signal<string[]> = computed<string[]>((): string[] =>
    (this.project()?.missing ?? []).map(missingLabel),
  );

  /**
   * Property localeId
   * @readonly
   *
   * @description
   * Locale of the running build, which picks the public page of the address.
   *
   * @type {string}
   */
  private readonly localeId: string = inject<string>(LOCALE_ID);

  /**
   * Property path
   * @readonly
   *
   * @description
   * Canonical publication address (`/fr/articles/<slug>` or `/en/articles/<slug>`).
   *
   * @type {Signal<string>}
   */
  protected readonly path: Signal<string> = computed<string>((): string => {
    const project: AdminProject | null = this.project();
    return project ? projectPublicPath(project.slug, this.localeId) : '';
  });

  /** The public path cut before each slash (`/fr`, `/articles`, `/slug`), for wrapping. */
  protected readonly pathSegments: Signal<readonly string[]> = computed<readonly string[]>(
    (): readonly string[] => this.path().split(/(?=\/)/),
  );
  // #endregion
}

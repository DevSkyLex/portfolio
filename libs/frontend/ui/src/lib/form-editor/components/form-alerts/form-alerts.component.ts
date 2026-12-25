import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  type InputSignal,
  type OutputEmitterRef,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideCircleAlert, lucideTriangleAlert } from '@ng-icons/lucide';
import { ALERT_IMPORTS } from '@internal/ui/lib/alert/constants/alert.imports';
import { ButtonDirective } from '@internal/ui/lib/button/button.directive';
import { SkeletonDirective } from '@internal/ui/lib/skeleton/skeleton.directive';
import { TileDirective } from '@internal/ui/lib/tile/tile.directive';
import { SETTINGS_SECTION } from '@internal/ui/lib/form-editor/constants/settings-section.constants';
import type { FormFailure } from '@internal/ui/lib/form-editor/components/form-alerts/models/form-failure.interface';
import { ConflictAlertDirective } from '@internal/ui/lib/form-editor/directives/conflict-alert/conflict-alert.directive';
import { restoreFocus } from '@internal/ui/lib/form-editor/utils/restore-focus/restore-focus.utils';

/**
 * Component FormAlertsComponent
 * @class FormAlertsComponent
 *
 * @description
 * What an edit page says above its form, or a list page in place of its list, always on a tile: the
 * version conflict, which offers to reload and says why a reload failed; then, until the form is
 * `ready`, the failure of the read with a retry, the missing entry (404) with the link back to its list
 * when the page names one, or the loading status over the skeleton of the tiles. The page gives the
 * sentences that name its content; the shared ones have a default. It takes no room when it has nothing
 * to say, so it stands beside the form in the column of the page, where the conflict and the retry find
 * the form that they return the focus to; a page that removes it with its alert places the focus itself.
 */
@Component({
  selector: 'ui-form-alerts',
  imports: [
    ALERT_IMPORTS,
    ButtonDirective,
    ConflictAlertDirective,
    NgIcon,
    RouterLink,
    SkeletonDirective,
    TileDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  templateUrl: './form-alerts.component.html',
})
export class FormAlertsComponent {
  // #region Properties
  /**
   * Property ready
   * @readonly
   *
   * @description
   * Whether the content is read: the form shows, and only a conflict may stand above it.
   *
   * @type {InputSignal<boolean>}
   */
  public readonly ready: InputSignal<boolean> = input.required<boolean>();

  /**
   * Property conflict
   * @readonly
   *
   * @description
   * Whether the last save met a newer version.
   *
   * @type {InputSignal<boolean>}
   */
  public readonly conflict: InputSignal<boolean> = input<boolean>(false);

  /**
   * Property conflictTitle
   * @readonly
   *
   * @description
   * What was changed elsewhere.
   *
   * @type {InputSignal<string>}
   */
  public readonly conflictTitle: InputSignal<string> = input<string>('');

  /**
   * Property conflictHint
   * @readonly
   *
   * @description
   * What reloading does to the changes of the form.
   *
   * @type {InputSignal<string>}
   */
  public readonly conflictHint: InputSignal<string> = input<string>(
    $localize`:@@ui.formAlerts.conflictHint:Recharger remplace vos modifications.`,
  );

  /**
   * Property failure
   * @readonly
   *
   * @description
   * Error of the read, if any.
   *
   * @type {InputSignal<FormFailure | null>}
   */
  public readonly failure: InputSignal<FormFailure | null> = input<FormFailure | null>(null);

  /**
   * Property failureTitle
   * @readonly
   *
   * @description
   * What could not be read; the message of the error follows it.
   *
   * @type {InputSignal<string>}
   */
  public readonly failureTitle: InputSignal<string> = input<string>('');

  /**
   * Property missingTitle
   * @readonly
   *
   * @description
   * Title of a 404, for the page of one entry; without it a 404 is a failure like the others.
   *
   * @type {InputSignal<string>}
   */
  public readonly missingTitle: InputSignal<string> = input<string>('');

  /**
   * Property missingHint
   * @readonly
   *
   * @description
   * Why the entry may be missing; a page whose content is masculine gives its own sentence.
   *
   * @type {InputSignal<string>}
   */
  public readonly missingHint: InputSignal<string> = input<string>(
    $localize`:@@ui.formAlerts.missingHint:Elle a peut-être été supprimée, ou son adresse est incorrecte.`,
  );

  /**
   * Property backLabel
   * @readonly
   *
   * @description
   * Link of the missing entry to its list, the parent route.
   *
   * @type {InputSignal<string>}
   */
  public readonly backLabel: InputSignal<string> = input<string>('');

  /**
   * Property loadingLabel
   * @readonly
   *
   * @description
   * Status said while the content is read.
   *
   * @type {InputSignal<string>}
   */
  public readonly loadingLabel: InputSignal<string> = input<string>('');

  /**
   * Property sections
   * @readonly
   *
   * @description
   * Number of tiles of the form, drawn by the skeleton.
   *
   * @type {InputSignal<number>}
   */
  public readonly sections: InputSignal<number> = input<number>(2);

  /**
   * Property reloaded
   * @readonly
   *
   * @description
   * Asks for the content again, after a conflict or a failure.
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly reloaded: OutputEmitterRef<void> = output<void>();

  /**
   * Property asked
   * @readonly
   *
   * @description
   * Whether the content was asked for again since the conflict showed, or since the failure of a first
   * read: only then does an error of the read answer the button.
   *
   * @type {WritableSignal<boolean>}
   */
  protected readonly asked: WritableSignal<boolean> = linkedSignal<boolean, boolean>({
    source: this.conflict,
    computation: (): boolean => false,
  });

  /**
   * Property missing
   * @readonly
   *
   * @description
   * Whether the failure is an entry that does not exist.
   *
   * @type {Signal<boolean>}
   */
  protected readonly missing: Signal<boolean> = computed<boolean>(
    (): boolean => this.missingTitle() !== '' && this.failure()?.status === 404,
  );

  /**
   * Property tiles
   * @readonly
   *
   * @description
   * Tiles of the skeleton.
   *
   * @type {Signal<readonly number[]>}
   */
  protected readonly tiles: Signal<readonly number[]> = computed<readonly number[]>(
    (): readonly number[] =>
      Array.from({ length: this.sections() }, (_: unknown, index: number): number => index),
  );

  /**
   * Property settings
   * @readonly
   *
   * @description
   * Classes of the settings forms, shared with the skeleton.
   *
   * @type {typeof SETTINGS_SECTION}
   */
  protected readonly settings: typeof SETTINGS_SECTION = SETTINGS_SECTION;

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Icons of the conflict and of a failure.
   *
   * @type {{ readonly conflict: typeof lucideTriangleAlert; readonly error: typeof lucideCircleAlert }}
   */
  protected readonly icons: {
    readonly conflict: typeof lucideTriangleAlert;
    readonly error: typeof lucideCircleAlert;
  } = { conflict: lucideTriangleAlert, error: lucideCircleAlert } as const;
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * « Réessayer » leaves with its alert while the content is read: once the answer shows, gives the focus
   * to the form, or to the button of the next failure.
   */
  public constructor() {
    const host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const injector: Injector = inject<Injector>(Injector);
    effect((): void => {
      if (!this.asked() || !(this.ready() || this.failure())) return;
      restoreFocus(
        host.parentElement ?? host,
        '[data-slot="alert"] button, [data-slot="alert"] a, form',
        injector,
      );
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method reload
   * @method reload
   *
   * @description
   * Asks the page for the content again.
   *
   * @returns {void}
   */
  protected reload(): void {
    this.asked.set(true);
    this.reloaded.emit();
  }
  // #endregion
}

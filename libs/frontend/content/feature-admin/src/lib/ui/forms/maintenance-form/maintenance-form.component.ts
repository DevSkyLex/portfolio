import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  type InputSignal,
  type InputSignalWithTransform,
  type OutputEmitterRef,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { FormField, form, validate, type FieldState, type FieldTree } from '@angular/forms/signals';
import {
  BadgeDirective,
  ConfirmDialogService,
  FieldComponent,
  FieldSetDirective,
  InputDirective,
  SwitchDirective,
} from '@vfortin/ui';
import { MAINTENANCE_LIMITS } from '@internal/content-web-feature-admin/lib/constants/maintenance-limits.constants';
import { SETTINGS_SECTION } from '@internal/content-web-feature-admin/lib/constants/settings-section.constants';
import type { ContentLocale } from '@internal/content-web-feature-admin/lib/models/content-locale/content-locale.type';
import type { LocaleFieldReading } from '@internal/content-web-feature-admin/lib/models/locale-field-reading/locale-field-reading.interface';
import type { LocaleFieldState } from '@internal/content-web-feature-admin/lib/models/locale-field-state/locale-field-state.type';
import { LocaleSwitchComponent } from '@internal/content-web-feature-admin/lib/ui/components/locale-switch/locale-switch.component';
import { SaveBarComponent } from '@internal/content-web-feature-admin/lib/ui/components/save-bar/save-bar.component';
import type { MaintenanceFormValues } from '@internal/content-web-feature-admin/lib/ui/forms/maintenance-form/models/maintenance-form-values.model';
import { focusFirstError } from '@internal/content-web-feature-admin/lib/utils/focus-error/focus-error.utils';
import { localeFieldStates } from '@internal/content-web-feature-admin/lib/utils/locale-field-states/locale-field-states.utils';
import { localizedFieldName } from '@internal/content-web-feature-admin/lib/utils/localized-field-name/localized-field-name.utils';

/**
 * Type FormError
 * @type FormError
 *
 * @description
 * Validation error of a message, or none.
 */
type FormError = { kind: string; message: string } | null;

/**
 * Component MaintenanceFormComponent
 * @class MaintenanceFormComponent
 *
 * @description
 * « Maintenance » form, in `SETTINGS_SECTION` sections: the switch with the stored state of the site and
 * what switching on does, then the optional message per language of the maintenance screen, with the
 * per-field locale toggle, and the `content-save-bar`. It emits the values; the page saves them with
 * `If-Match` and attaches the server field errors (`message.fr`, `message.en`).
 */
@Component({
  selector: 'content-maintenance-form',
  imports: [
    BadgeDirective,
    FieldComponent,
    FieldSetDirective,
    FormField,
    InputDirective,
    LocaleSwitchComponent,
    SaveBarComponent,
    SwitchDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './maintenance-form.component.html',
})
export class MaintenanceFormComponent {
  // #region Properties
  /**
   * Property values
   * @readonly
   *
   * @description
   * Stored values; a new object resets the form.
   *
   * @type {InputSignal<MaintenanceFormValues>}
   */
  public readonly values: InputSignal<MaintenanceFormValues> =
    input.required<MaintenanceFormValues>();

  /**
   * Property pending
   * @readonly
   *
   * @description
   * Whether a save is running; the fields and the save button are disabled meanwhile.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly pending: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property serverErrors
   * @readonly
   *
   * @description
   * Field errors of the last save, by contract path.
   *
   * @type {InputSignal<readonly { readonly field: string; readonly message: string }[]>}
   */
  public readonly serverErrors: InputSignal<
    readonly { readonly field: string; readonly message: string }[]
  > = input<readonly { readonly field: string; readonly message: string }[]>([]);

  /**
   * Property submitted
   * @readonly
   *
   * @description
   * Valid values to save.
   *
   * @type {OutputEmitterRef<MaintenanceFormValues>}
   */
  public readonly submitted: OutputEmitterRef<MaintenanceFormValues> =
    output<MaintenanceFormValues>();

  /**
   * Property shown
   * @readonly
   *
   * @description
   * Language the message field shows.
   *
   * @type {WritableSignal<ContentLocale>}
   */
  protected readonly shown: WritableSignal<ContentLocale> = signal<ContentLocale>('fr');

  /**
   * Property max
   * @readonly
   *
   * @description
   * Longest message per language.
   *
   * @type {number}
   */
  protected readonly max: number = MAINTENANCE_LIMITS.message;

  /**
   * Property label
   * @readonly
   *
   * @description
   * Label of the message field, also naming its language toggle.
   *
   * @type {string}
   */
  protected readonly label: string = $localize`:@@admin.maintenance.form.message:Message`;

  /**
   * Property settings
   * @readonly
   *
   * @description
   * Section layout classes.
   *
   * @type {typeof SETTINGS_SECTION}
   */
  protected readonly settings: typeof SETTINGS_SECTION = SETTINGS_SECTION;

  /**
   * Property fieldName
   * @readonly
   *
   * @description
   * Accessible name of a localized control (« Message en français »).
   *
   * @type {typeof localizedFieldName}
   */
  protected readonly fieldName: typeof localizedFieldName = localizedFieldName;

  /**
   * Property host
   * @readonly
   *
   * @description
   * Host element, searched for the first field in error.
   *
   * @type {HTMLElement}
   */
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Injector of the focus on the first error, once the messages are rendered.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);

  /**
   * Property confirmations
   * @readonly
   *
   * @description
   * Confirmation dialog of « Abandonner ».
   *
   * @type {ConfirmDialogService}
   */
  private readonly confirmations: ConfirmDialogService =
    inject<ConfirmDialogService>(ConfirmDialogService);

  /**
   * Property sentValues
   * @readonly
   *
   * @description
   * Values of the last submission, to attach server errors while the field still holds them.
   *
   * @type {WritableSignal<MaintenanceFormValues | null>}
   */
  private readonly sentValues: WritableSignal<MaintenanceFormValues | null> =
    signal<MaintenanceFormValues | null>(null);

  /**
   * Property model
   * @readonly
   *
   * @description
   * Edited values.
   *
   * @type {WritableSignal<MaintenanceFormValues>}
   */
  private readonly model: WritableSignal<MaintenanceFormValues> = signal<MaintenanceFormValues>({
    enabled: false,
    message: { fr: '', en: '' },
  });

  /**
   * Property maintenanceForm
   * @readonly
   *
   * @description
   * Signal form of the values: each message within the limit, both optional.
   *
   * @type {FieldTree<MaintenanceFormValues, string | number, 'writable'>}
   */
  protected readonly maintenanceForm: FieldTree<
    MaintenanceFormValues,
    string | number,
    'writable'
  > = form(this.model, (path): void => {
    for (const locale of ['fr', 'en'] as const) {
      validate(path.message[locale], ({ value }): FormError => {
        if (value().trim().length > MAINTENANCE_LIMITS.message)
          return {
            kind: 'maxLength',
            message: $localize`:@@admin.maintenance.form.error.maxLength:${MAINTENANCE_LIMITS.message}:max: caractères maximum.`,
          };
        return this.serverError(locale, value());
      });
    }
  });

  /**
   * Property dirty
   * @readonly
   *
   * @description
   * Whether the values differ from the last stored ones.
   *
   * @type {Signal<boolean>}
   */
  public readonly dirty: Signal<boolean> = computed<boolean>((): boolean =>
    this.maintenanceForm().dirty(),
  );
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Resets the form on new stored values and shows the language of a server error.
   */
  public constructor() {
    effect((): void => {
      const values: MaintenanceFormValues = this.values();
      untracked((): void => {
        this.maintenanceForm().reset(structuredClone(values));
        this.sentValues.set(null);
      });
    });
    effect((): void => {
      if (this.serverErrors().length > 0) untracked((): void => this.revealErrors());
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method submit
   * @method submit
   *
   * @description
   * Emits the values when valid; otherwise marks the fields touched and shows the invalid language.
   *
   * @returns {void} Completes after emitting or revealing the errors.
   */
  public submit(): void {
    if (this.pending()) return;
    const state: FieldState<MaintenanceFormValues, string | number> = this.maintenanceForm();
    if (state.invalid()) {
      this.revealErrors();
      return;
    }
    const values: MaintenanceFormValues = structuredClone(this.model());
    this.sentValues.set(values);
    this.submitted.emit(structuredClone(values));
  }

  /**
   * Method onSubmit
   * @method onSubmit
   *
   * @description
   * Native form submission.
   *
   * @param {Event} event - Submit event.
   * @returns {void} Completes after submitting.
   */
  protected onSubmit(event: Event): void {
    event.preventDefault();
    this.submit();
  }

  /**
   * Method discard
   * @method discard
   *
   * @description
   * Restores the stored values after confirmation; the save bar then leaves and hands its focus to the
   * form.
   *
   * @returns {Promise<void>} Completion.
   */
  protected async discard(): Promise<void> {
    if (this.pending() || !this.dirty()) return;
    const accepted: boolean = await this.confirmations.confirm({
      title: $localize`:@@admin.maintenance.confirm.discard.title:Abandonner les modifications ?`,
      description: $localize`:@@admin.maintenance.confirm.changesLost:Les modifications de la maintenance seront perdues.`,
      confirmLabel: $localize`:@@admin.maintenance.confirm.discard.confirm:Abandonner`,
      cancelLabel: $localize`:@@admin.maintenance.confirm.keepEditing:Continuer la modification`,
      tone: 'danger',
    });
    if (!accepted || this.pending()) return;
    this.maintenanceForm().reset(structuredClone(this.values()));
  }

  /**
   * Method messageError
   * @method messageError
   *
   * @description
   * Error shown under the message in a language, once touched or after a refused save.
   *
   * @param {ContentLocale} locale - Language.
   * @returns {string | null} Message, or none.
   */
  protected messageError(locale: ContentLocale): string | null {
    const state: FieldState<string, string | number> = this.maintenanceForm.message[locale]();
    return state.touched() || this.serverErrors().length > 0
      ? (state.errors()[0]?.message ?? null)
      : null;
  }

  /**
   * Method messageLength
   * @method messageLength
   *
   * @description
   * Trimmed length of the message in a language.
   *
   * @param {ContentLocale} locale - Language.
   * @returns {number} Characters.
   */
  protected messageLength(locale: ContentLocale): number {
    return this.maintenanceForm.message[locale]().value().trim().length;
  }

  /**
   * Method localeStates
   * @method localeStates
   *
   * @description
   * State of each language on the toggle; the message is optional, so none is missing while both are
   * empty.
   *
   * @returns {Readonly<Record<ContentLocale, LocaleFieldState>>} States.
   */
  protected localeStates(): Readonly<Record<ContentLocale, LocaleFieldState>> {
    return localeFieldStates(
      (locale: ContentLocale): LocaleFieldReading => ({
        error: this.messageError(locale) !== null,
        empty: this.messageLength(locale) === 0,
      }),
      false,
    );
  }

  /**
   * Method describedBy
   * @method describedBy
   *
   * @description
   * Descriptions of the message control: its error, then its count.
   *
   * @param {string} id - Control id.
   * @param {string | null} error - Shown error.
   * @returns {string} Space-separated ids.
   */
  protected describedBy(id: string, error: string | null): string {
    return error ? `${id}-error ${id}-count` : `${id}-count`;
  }

  /**
   * Method revealErrors
   * @method revealErrors
   *
   * @description
   * Shows the errors, in the other language when only it is invalid, and focuses the message in error.
   *
   * @returns {void} Completes after switching the language if needed.
   */
  private revealErrors(): void {
    this.maintenanceForm().markAsTouched();
    const current: ContentLocale = this.shown();
    const other: ContentLocale = current === 'fr' ? 'en' : 'fr';
    if (
      !this.maintenanceForm.message[current]().invalid() &&
      this.maintenanceForm.message[other]().invalid()
    )
      this.shown.set(other);
    focusFirstError(this.host, this.injector);
  }

  /**
   * Method serverError
   * @method serverError
   *
   * @description
   * Server error of a message while the field still holds the value sent.
   *
   * @param {ContentLocale} locale - Language.
   * @param {string} value - Current value.
   * @returns {FormError} Error, or none.
   */
  private serverError(locale: ContentLocale, value: string): FormError {
    const sent: MaintenanceFormValues | null = this.sentValues();
    if (!sent || sent.message[locale] !== value) return null;
    const error: { readonly field: string; readonly message: string } | undefined =
      this.serverErrors().find(
        (candidate: { readonly field: string }): boolean => candidate.field === `message.${locale}`,
      );
    return error ? { kind: 'server', message: error.message } : null;
  }
  // #endregion
}

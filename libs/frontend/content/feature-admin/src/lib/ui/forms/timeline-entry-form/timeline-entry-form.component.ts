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
import {
  FormField,
  form,
  REQUIRED,
  metadata,
  required,
  validate,
  type FieldState,
  type FieldTree,
} from '@angular/forms/signals';
import { NgIcon } from '@ng-icons/core';
import { lucideCircleAlert } from '@ng-icons/lucide';
import {
  AlertDirective,
  AlertTitleDirective,
  AutocompleteComponent,
  ConfirmDialogService,
  FieldComponent,
  FieldErrorDirective,
  FieldSetDirective,
  InputDirective,
  PeriodPickerComponent,
  TagsInputComponent,
  type PeriodBound,
} from '@vfortin/ui';
import { techKey } from '@vfortin/content-web-ui';
import { SETTINGS_SECTION } from '@internal/content-web-feature-admin/lib/constants/settings-section.constants';
import { TIMELINE_ENTRY_LIMITS } from '@internal/content-web-feature-admin/lib/constants/timeline-entry-limits.constants';
import type { ContentLocale } from '@internal/content-web-feature-admin/lib/models/content-locale/content-locale.type';
import type { LocaleFieldReading } from '@internal/content-web-feature-admin/lib/models/locale-field-reading/locale-field-reading.interface';
import type { LocaleFieldState } from '@internal/content-web-feature-admin/lib/models/locale-field-state/locale-field-state.type';
import type { TimelineKindTexts } from '@internal/content-web-feature-admin/lib/models/timeline-kind-texts/timeline-kind-texts.interface';
import { LocaleSwitchComponent } from '@internal/content-web-feature-admin/lib/ui/components/locale-switch/locale-switch.component';
import { SaveBarComponent } from '@internal/content-web-feature-admin/lib/ui/components/save-bar/save-bar.component';
import type { TimelineEntryFormModel } from '@internal/content-web-feature-admin/lib/ui/forms/timeline-entry-form/models/timeline-entry-form-model.model';
import type { TimelineEntryFormValues } from '@internal/content-web-feature-admin/lib/ui/forms/timeline-entry-form/models/timeline-entry-form-values.model';
import { focusFirstError } from '@internal/content-web-feature-admin/lib/utils/focus-error/focus-error.utils';
import { localeFieldStates } from '@internal/content-web-feature-admin/lib/utils/locale-field-states/locale-field-states.utils';
import { localizedFieldName } from '@internal/content-web-feature-admin/lib/utils/localized-field-name/localized-field-name.utils';
import {
  toTimelineFormModel,
  toTimelineFormValues,
} from '@internal/content-web-feature-admin/lib/utils/timeline-form-period/timeline-form-period.utils';
import { timelineServerPath } from '@internal/content-web-feature-admin/lib/utils/timeline-server-path/timeline-server-path.utils';

/**
 * Type TextKey
 *
 * @description
 * Localized fields of the form.
 */
type TextKey = 'title' | 'place' | 'description';

/**
 * Type FormError
 *
 * @description
 * Validation error returned by the form rules.
 */
type FormError = { kind: string; message: string } | null;

/**
 * Component TimelineEntryFormComponent
 * @class TimelineEntryFormComponent
 *
 * @description
 * Bilingual timeline entry editor in two `SETTINGS_SECTION` sections: « Contenu » with the title, place
 * and description (counters within the contract bounds), each field switching between its French and
 * English text with the language toggle of its label row, and « Période et technos », shared by both
 * languages; then the `content-save-bar` (« Abandonner » after a confirmation, « Enregistrer » with
 * Ctrl/Cmd+S from the page). An entry is public at once, so both languages are required; the period is
 * one `ui-period-picker` of months, « En cours » leaving the end empty. Server field errors stay on
 * their fields until the value sent changes. Copy is French source with English targets.
 */
@Component({
  selector: 'content-timeline-entry-form',
  imports: [
    AlertDirective,
    AlertTitleDirective,
    AutocompleteComponent,
    FieldComponent,
    FieldErrorDirective,
    FieldSetDirective,
    FormField,
    InputDirective,
    LocaleSwitchComponent,
    NgIcon,
    PeriodPickerComponent,
    SaveBarComponent,
    TagsInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './timeline-entry-form.component.html',
})
export class TimelineEntryFormComponent {
  // #region Properties
  /**
   * Property values
   * @readonly
   *
   * @description
   * Values to edit; each new object resets the form.
   *
   * @type {InputSignal<TimelineEntryFormValues>}
   */
  public readonly values: InputSignal<TimelineEntryFormValues> =
    input.required<TimelineEntryFormValues>();

  /**
   * Property texts
   * @readonly
   *
   * @description
   * Copy of the kind (placeholders).
   *
   * @type {InputSignal<TimelineKindTexts>}
   */
  public readonly texts: InputSignal<TimelineKindTexts> = input.required<TimelineKindTexts>();

  /**
   * Property pending
   * @readonly
   *
   * @description
   * Whether a write is running: the fields are disabled.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly pending: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property creating
   * @readonly
   *
   * @description
   * Whether the values are a new entry: a clean form may still be saved once valid.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly creating: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property placeSuggestions
   * @readonly
   *
   * @description
   * Places offered by the « Lieu » field per language; the field still accepts any text.
   *
   * @type {InputSignal<Readonly<Record<ContentLocale, readonly string[]>>>}
   */
  public readonly placeSuggestions: InputSignal<
    Readonly<Record<ContentLocale, readonly string[]>>
  > = input<Readonly<Record<ContentLocale, readonly string[]>>>({ fr: [], en: [] });

  /**
   * Property serverErrors
   * @readonly
   *
   * @description
   * Field errors of the last refused write, with the API's paths.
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
   * Emits the valid values to save.
   *
   * @type {OutputEmitterRef<TimelineEntryFormValues>}
   */
  public readonly submitted: OutputEmitterRef<TimelineEntryFormValues> =
    output<TimelineEntryFormValues>();

  /**
   * Property shown
   * @readonly
   *
   * @description
   * Language each localized field shows; a submit with errors switches a field to its language in
   * error.
   *
   * @type {WritableSignal<Readonly<Record<TextKey, ContentLocale>>>}
   */
  protected readonly shown: WritableSignal<Readonly<Record<TextKey, ContentLocale>>> = signal<
    Readonly<Record<TextKey, ContentLocale>>
  >({ title: 'fr', place: 'fr', description: 'fr' });

  /**
   * Property fields
   * @readonly
   *
   * @description
   * Localized fields with their label, bound and control.
   */
  protected readonly fields: readonly {
    readonly key: TextKey;
    readonly label: string;
    readonly max: number;
    readonly multiline: boolean;
  }[] = [
    {
      key: 'title',
      label: $localize`:@@admin.timeline.form.title:Intitulé`,
      max: TIMELINE_ENTRY_LIMITS.title,
      multiline: false,
    },
    {
      key: 'place',
      label: $localize`:@@admin.timeline.form.place:Lieu`,
      max: TIMELINE_ENTRY_LIMITS.place,
      multiline: false,
    },
    {
      key: 'description',
      label: $localize`:@@admin.timeline.form.description:Description`,
      max: TIMELINE_ENTRY_LIMITS.description,
      multiline: true,
    },
  ];

  /**
   * Property periodMin
   * @readonly
   *
   * @description
   * Earliest month of the period picker, the contract's first year.
   *
   * @type {PeriodBound}
   */
  protected readonly periodMin: PeriodBound = { year: TIMELINE_ENTRY_LIMITS.yearMin, month: 1 };

  /**
   * Property periodMax
   * @readonly
   *
   * @description
   * Latest month of the period picker: December five years ahead, within the contract.
   *
   * @type {PeriodBound}
   */
  protected readonly periodMax: PeriodBound = {
    year: Math.min(new Date().getFullYear() + 5, TIMELINE_ENTRY_LIMITS.yearMax),
    month: 12,
  };

  /**
   * Property techLimit
   * @readonly
   *
   * @description
   * Largest technology list.
   *
   * @type {number}
   */
  protected readonly techLimit: number = TIMELINE_ENTRY_LIMITS.techs;

  /**
   * Property techsHint
   * @readonly
   *
   * @description
   * How a technology is added, under its field.
   *
   * @type {string}
   */
  protected readonly techsHint: string = $localize`:@@admin.timeline.form.techsNote:${TIMELINE_ENTRY_LIMITS.techs}:max: clés au plus. Entrée ou une virgule ajoute la clé.`;

  /**
   * Property normalizeTech
   * @readonly
   *
   * @description
   * Stores a typed technology as a catalogue key (`techKey`: trimmed, lowercase, an alias such as
   * `postgres` replaced by `postgresql`).
   *
   * @type {(raw: string) => string}
   */
  protected readonly normalizeTech: (raw: string) => string = techKey;

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icon of the alert and the field errors.
   */
  protected readonly icons: { readonly alert: typeof lucideCircleAlert } = {
    alert: lucideCircleAlert,
  } as const;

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
   * Accessible name of a localized control (« Intitulé en français »).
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
   * Asks before discarding changes.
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
   * Values of the last submission, to keep a server error on its field until that value changes.
   *
   * @type {WritableSignal<TimelineEntryFormModel | null>}
   */
  private readonly sentValues: WritableSignal<TimelineEntryFormModel | null> =
    signal<TimelineEntryFormModel | null>(null);

  /**
   * Property model
   * @readonly
   *
   * @description
   * Form model, the values with one period (`toTimelineFormModel`).
   *
   * @type {WritableSignal<TimelineEntryFormModel>}
   */
  private readonly model: WritableSignal<TimelineEntryFormModel> = signal<TimelineEntryFormModel>({
    title: { fr: '', en: '' },
    place: { fr: '', en: '' },
    description: { fr: '', en: '' },
    period: null,
    techs: [],
  });

  /**
   * Property entryForm
   * @readonly
   *
   * @description
   * Signal Form over the model with the contract's rules (D10 browser copy).
   *
   * @type {FieldTree<TimelineEntryFormModel, string | number, 'writable'>}
   */
  protected readonly entryForm: FieldTree<TimelineEntryFormModel, string | number, 'writable'> =
    form(this.model, (path): void => {
      for (const field of this.fields) {
        for (const locale of ['fr', 'en'] as const) {
          validate(path[field.key][locale], ({ value }): FormError => {
            const text: string = value().trim();
            if (text === '')
              return {
                kind: 'required',
                message:
                  locale === 'fr'
                    ? $localize`:@@admin.timeline.form.error.frRequired:Le texte français est obligatoire.`
                    : $localize`:@@admin.timeline.form.error.enRequired:Le texte anglais est obligatoire : l’entrée est publiée dès son enregistrement.`,
              };
            if (text.length > field.max)
              return {
                kind: 'maxLength',
                message: $localize`:@@admin.timeline.form.error.maxLength:${field.max}:max: caractères maximum.`,
              };
            return this.serverError(`${field.key}.${locale}`, value());
          });
        }
      }
      // The place's autocomplete takes `aria-required` from the field state, not from an attribute;
      // the emptiness error stays the trimmed check above.
      metadata(path.place.fr, REQUIRED, (): boolean => true);
      metadata(path.place.en, REQUIRED, (): boolean => true);
      required(path.period, {
        message: $localize`:@@admin.timeline.form.error.period:Choisissez le début, puis la fin ou « En cours ».`,
      });
      // The picker keeps the end after the start; the API's start and end errors land here.
      validate(path.period, ({ value }): FormError => this.serverError('period', value()));
      validate(path.techs, ({ value }): FormError => {
        const keys: string[] = value();
        if (
          keys.length > TIMELINE_ENTRY_LIMITS.techs ||
          keys.some((key: string): boolean => !TIMELINE_ENTRY_LIMITS.key.test(key))
        )
          return {
            kind: 'techs',
            message: $localize`:@@admin.timeline.form.error.techs:${TIMELINE_ENTRY_LIMITS.techs}:max: clés maximum, en minuscules et tirets (vue, ci-cd).`,
          };
        return this.serverError('techs', value());
      });
    });

  /**
   * Property dirty
   * @readonly
   *
   * @description
   * Whether the form holds unsaved changes.
   *
   * @type {Signal<boolean>}
   */
  public readonly dirty: Signal<boolean> = computed<boolean>((): boolean =>
    this.entryForm().dirty(),
  );

  /**
   * Property summary
   * @readonly
   *
   * @description
   * Message above the form once a submission found errors; it names the period and the technologies
   * when only they are wrong.
   *
   * @type {Signal<string | null>}
   */
  protected readonly summary: Signal<string | null> = computed<string | null>((): string | null => {
    const state: FieldState<TimelineEntryFormModel, string | number> = this.entryForm();
    if (!state.touched() || !state.invalid()) return null;
    const textsInvalid: boolean = this.fields.some(
      (field): boolean =>
        this.entryForm[field.key].fr().invalid() || this.entryForm[field.key].en().invalid(),
    );
    return textsInvalid
      ? $localize`:@@admin.timeline.form.summary.texts:Corrigez les champs signalés, en français et en anglais, avant d’enregistrer.`
      : $localize`:@@admin.timeline.form.summary.shared:Corrigez la période ou les technos avant d’enregistrer.`;
  });
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Resets the form, and forgets the last submission, whenever new values arrive; shows the fields
   * refused by the API in the language in error.
   */
  public constructor() {
    effect((): void => {
      const values: TimelineEntryFormValues = this.values();
      untracked((): void => {
        this.entryForm().reset(toTimelineFormModel(values));
        this.sentValues.set(null);
      });
    });
    // A refused write shows each field in the language its error is in.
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
   * Emits the values when valid; otherwise shows every error and opens a language in error.
   */
  public submit(): void {
    if (this.pending()) return;
    const state: FieldState<TimelineEntryFormModel, string | number> = this.entryForm();
    if (state.invalid()) {
      this.revealErrors();
      return;
    }
    this.sentValues.set(structuredClone(this.model()));
    this.submitted.emit(toTimelineFormValues(this.model()));
  }

  /**
   * Method onSubmit
   * @method onSubmit
   *
   * @description
   * Native submission (Enter, « Enregistrer »).
   *
   * @param {Event} event - Submit event.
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
   * Restores the loaded values once confirmed; the save bar then leaves and hands its focus to the form.
   *
   * @returns {Promise<void>} Completion after the decision.
   */
  protected async discard(): Promise<void> {
    if (this.pending() || !this.dirty()) return;
    const accepted: boolean = await this.confirmations.confirm({
      title: $localize`:@@admin.timeline.confirm.discard.title:Abandonner les modifications ?`,
      description: $localize`:@@admin.timeline.confirm.changesLost:Les modifications de cette entrée seront perdues.`,
      confirmLabel: $localize`:@@admin.timeline.confirm.discard.confirm:Abandonner`,
      cancelLabel: $localize`:@@admin.timeline.confirm.keepEditing:Continuer la modification`,
      tone: 'danger',
    });
    if (!accepted || this.pending()) return;
    this.entryForm().reset(toTimelineFormModel(this.values()));
  }

  /**
   * Method textError
   * @method textError
   *
   * @description
   * Visible error of a localized field.
   *
   * @param {TextKey} key - Field.
   * @param {ContentLocale} locale - Language.
   *
   * @returns {string | null} Message, or `null`.
   */
  protected textError(key: TextKey, locale: ContentLocale): string | null {
    return this.visibleError(this.entryForm[key][locale]());
  }

  /**
   * Method textLength
   * @method textLength
   *
   * @description
   * Trimmed length of a localized field, for its counter.
   *
   * @param {TextKey} key - Field.
   * @param {ContentLocale} locale - Language.
   *
   * @returns {number} Length.
   */
  protected textLength(key: TextKey, locale: ContentLocale): number {
    return this.entryForm[key][locale]().value().trim().length;
  }

  /**
   * Method show
   * @method show
   *
   * @description
   * Shows a field in a language.
   *
   * @param {TextKey} key - Field.
   * @param {ContentLocale} locale - Language.
   *
   * @returns {void}
   */
  protected show(key: TextKey, locale: ContentLocale): void {
    this.shown.update(
      (
        shown: Readonly<Record<TextKey, ContentLocale>>,
      ): Readonly<Record<TextKey, ContentLocale>> => ({
        ...shown,
        [key]: locale,
      }),
    );
  }

  /**
   * Method localeStates
   * @method localeStates
   *
   * @description
   * State of each language of a field for its switch.
   *
   * @param {TextKey} key - Field.
   *
   * @returns {Readonly<Record<ContentLocale, LocaleFieldState>>} States.
   */
  protected localeStates(key: TextKey): Readonly<Record<ContentLocale, LocaleFieldState>> {
    return localeFieldStates((locale: ContentLocale): LocaleFieldReading => ({
      error: this.textError(key, locale) !== null,
      empty: this.textLength(key, locale) === 0,
    }));
  }

  /**
   * Method settingError
   * @method settingError
   *
   * @description
   * Visible error of a shared setting.
   *
   * @param {'period' | 'techs'} key - Field.
   *
   * @returns {string | null} Message, or `null`.
   */
  protected settingError(key: 'period' | 'techs'): string | null {
    return this.visibleError(this.entryForm[key]());
  }

  /**
   * Method describedBy
   * @method describedBy
   *
   * @description
   * `aria-describedby` of a control: its error, then its counter.
   *
   * @param {string} id - Control identifier.
   * @param {string | null} error - Visible error.
   *
   * @returns {string} Identifiers.
   */
  protected describedBy(id: string, error: string | null): string {
    return error ? `${id}-error ${id}-count` : `${id}-count`;
  }

  /**
   * Method visibleError
   * @method visibleError
   *
   * @description
   * First error of a field once touched or after a refused write.
   *
   * @param {FieldState<unknown, string | number>} state - Field state.
   *
   * @returns {string | null} Message, or `null`.
   */
  private visibleError(state: FieldState<unknown, string | number>): string | null {
    return state.touched() || this.serverErrors().length > 0
      ? (state.errors()[0]?.message ?? null)
      : null;
  }

  /**
   * Method revealErrors
   * @method revealErrors
   *
   * @description
   * Shows every error, switches each field whose shown language is valid to its other language when
   * that one holds an error, then focuses the first field in error.
   */
  private revealErrors(): void {
    this.entryForm().markAsTouched();
    const shown: Record<TextKey, ContentLocale> = { ...this.shown() };
    for (const field of this.fields) {
      const current: ContentLocale = shown[field.key];
      const other: ContentLocale = current === 'fr' ? 'en' : 'fr';
      if (
        !this.entryForm[field.key][current]().invalid() &&
        this.entryForm[field.key][other]().invalid()
      )
        shown[field.key] = other;
    }
    this.shown.set(shown);
    focusFirstError(this.host, this.injector);
  }

  /**
   * Method serverError
   * @method serverError
   *
   * @description
   * Server error of a field while its value is still the one sent.
   *
   * @param {string} field - Form path (`title.en`, `period`, `techs`).
   * @param {unknown} value - Current value.
   *
   * @returns {FormError} Error, or `null`.
   */
  private serverError(field: string, value: unknown): FormError {
    const sent: TimelineEntryFormModel | null = this.sentValues();
    if (!sent) return null;
    const before: unknown = field
      .split('.')
      .reduce<unknown>(
        (current: unknown, key: string): unknown =>
          current && typeof current === 'object'
            ? (current as Record<string, unknown>)[key]
            : undefined,
        sent,
      );
    if (JSON.stringify(before) !== JSON.stringify(value)) return null;
    const error: { readonly field: string; readonly message: string } | undefined =
      this.serverErrors().find(
        (candidate: { readonly field: string }): boolean =>
          timelineServerPath(candidate.field) === field,
      );
    return error ? { kind: 'server', message: error.message } : null;
  }
  // #endregion
}

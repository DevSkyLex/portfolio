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
  viewChild,
  type InputSignal,
  type InputSignalWithTransform,
  type OutputEmitterRef,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { FormField, form, validate, type FieldState, type FieldTree } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideCircleAlert } from '@ng-icons/lucide';
import {
  MAIL_TEXT_LIMITS,
  type MailTemplateKind,
  type ServerFieldError,
} from '@vfortin/contact-web-data-access';
import {
  AlertDirective,
  AlertTitleDirective,
  BadgeDirective,
  ButtonDirective,
  ConfirmDialogService,
  FieldComponent,
  FieldSetDirective,
  focusFirstError,
  InputDirective,
  localeFieldStates,
  LocaleSwitchComponent,
  localizedFieldName,
  refusedSave,
  SaveBarComponent,
  SETTINGS_SECTION,
  SwitchDirective,
  TileDirective,
  TooltipDirective,
  type ContentLocale,
  type LocaleFieldReading,
  type LocaleFieldState,
} from '@vfortin/ui';
import { LEGAL_PATH } from '@internal/contact-web-feature-admin/lib/constants/mail-delivery.constants';
import { MAIL_COLUMNS } from '@internal/contact-web-feature-admin/lib/constants/mail-preview.constants';
import { MAIL_VARIABLE_LABELS } from '@internal/contact-web-feature-admin/lib/constants/mail-variables.constants';
import type { MailPreviewText } from '@internal/contact-web-feature-admin/lib/models/mail-preview-text/mail-preview-text.interface';
import type { MailTemplateFormValues } from '@internal/contact-web-feature-admin/lib/ui/forms/mail-template-form/models/mail-template-form-values.model';
import { insertText } from '@internal/contact-web-feature-admin/lib/utils/insert-text/insert-text.utils';
import {
  unknownVariable,
  variableCode,
} from '@internal/contact-web-feature-admin/lib/utils/mail-variables/mail-variables.utils';

/**
 * Type TextKey
 *
 * @description
 * Texts of the mail, each in the language on screen.
 */
type TextKey = 'subject' | 'body';

/**
 * Type FormError
 *
 * @description
 * Validation error returned by the form rules.
 */
type FormError = { kind: string; message: string } | null;

/**
 * Component MailTemplateFormComponent
 * @class MailTemplateFormComponent
 *
 * @description
 * Text of one kind of mail: its subject and its message in the language chosen once for the page, with the
 * variables of the kind to insert at the caret, and what the kind adds: the name of a reply template and whether it
 * is offered, or whether the acknowledgement is sent. The preview is projected beside the fields, under them on a
 * narrow page, and reads the text on screen from `text`. An unknown variable is an error before the service says it.
 */
@Component({
  selector: 'contact-mail-template-form',
  imports: [
    AlertDirective,
    AlertTitleDirective,
    BadgeDirective,
    ButtonDirective,
    FieldComponent,
    FieldSetDirective,
    FormField,
    InputDirective,
    LocaleSwitchComponent,
    NgIcon,
    RouterLink,
    SaveBarComponent,
    SwitchDirective,
    TileDirective,
    TooltipDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mail-template-form.component.html',
})
export class MailTemplateFormComponent {
  // #region Properties
  /**
   * Property kind
   * @readonly
   *
   * @description
   * Kind of the mail, which tells the fields to show.
   *
   * @type {InputSignal<MailTemplateKind>}
   */
  public readonly kind: InputSignal<MailTemplateKind> = input.required<MailTemplateKind>();

  /**
   * Property values
   * @readonly
   *
   * @description
   * Values to edit; each new object resets the form.
   *
   * @type {InputSignal<MailTemplateFormValues>}
   */
  public readonly values: InputSignal<MailTemplateFormValues> =
    input.required<MailTemplateFormValues>();

  /**
   * Property variables
   * @readonly
   *
   * @description
   * Variables that the service knows for this kind.
   *
   * @type {InputSignal<readonly string[]>}
   */
  public readonly variables: InputSignal<readonly string[]> = input.required<readonly string[]>();

  /**
   * Property creating
   * @readonly
   *
   * @description
   * Whether the values are a new template: a clean form may still be saved.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly creating: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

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
   * Property serverErrors
   * @readonly
   *
   * @description
   * Field errors of the last refused write, with the paths of the service (`name`, `subject.en`, `body.fr`).
   *
   * @type {InputSignal<readonly ServerFieldError[]>}
   */
  public readonly serverErrors: InputSignal<readonly ServerFieldError[]> = input<
    readonly ServerFieldError[]
  >([]);

  /**
   * Property submitted
   * @readonly
   *
   * @description
   * Emits the valid values to save.
   *
   * @type {OutputEmitterRef<MailTemplateFormValues>}
   */
  public readonly submitted: OutputEmitterRef<MailTemplateFormValues> =
    output<MailTemplateFormValues>();

  /**
   * Property shown
   * @readonly
   *
   * @description
   * Language of the page; a save with errors moves it to the language in error.
   *
   * @type {WritableSignal<ContentLocale>}
   */
  protected readonly shown: WritableSignal<ContentLocale> = signal<ContentLocale>('fr');

  /**
   * Property limits
   * @readonly
   *
   * @description
   * Bounds of the texts.
   *
   * @type {typeof MAIL_TEXT_LIMITS}
   */
  protected readonly limits: typeof MAIL_TEXT_LIMITS = MAIL_TEXT_LIMITS;

  /**
   * Property labels
   * @readonly
   *
   * @description
   * Name of each variable on its button.
   *
   * @type {ReadonlyMap<string, string>}
   */
  protected readonly labels: ReadonlyMap<string, string> = MAIL_VARIABLE_LABELS;

  /**
   * Property textLabels
   * @readonly
   *
   * @description
   * Label of each text of the mail.
   *
   * @type {Readonly<Record<TextKey, string>>}
   */
  protected readonly textLabels: Readonly<Record<TextKey, string>> = {
    subject: $localize`:@@admin.mails.form.subject:Objet`,
    body: $localize`:@@admin.mails.form.body:Message`,
  };

  /**
   * Property textTitle
   * @readonly
   *
   * @description
   * Title of the texts, which also names the switch of their language.
   *
   * @type {string}
   */
  protected readonly textTitle: string = $localize`:@@admin.mails.form.text:Texte`;

  /**
   * Property legalPath
   * @readonly
   *
   * @description
   * Page of the privacy policy.
   *
   * @type {string}
   */
  protected readonly legalPath: string = LEGAL_PATH;

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icon of the alert.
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
   * Property columns
   * @readonly
   *
   * @description
   * Classes of the tiles and of the preview beside them.
   *
   * @type {string}
   */
  protected readonly columns: string = MAIL_COLUMNS;

  /**
   * Property code
   * @readonly
   *
   * @description
   * What a button inserts.
   *
   * @type {typeof variableCode}
   */
  protected readonly code: typeof variableCode = variableCode;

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
   * Property subjectField
   * @readonly
   *
   * @description
   * Field of the subject, where a variable may go.
   *
   * @type {Signal<ElementRef<HTMLInputElement>>}
   */
  private readonly subjectField: Signal<ElementRef<HTMLInputElement>> =
    viewChild.required<ElementRef<HTMLInputElement>>('subjectField');

  /**
   * Property bodyField
   * @readonly
   *
   * @description
   * Field of the message, where a variable goes when neither text was used yet.
   *
   * @type {Signal<ElementRef<HTMLTextAreaElement>>}
   */
  private readonly bodyField: Signal<ElementRef<HTMLTextAreaElement>> =
    viewChild.required<ElementRef<HTMLTextAreaElement>>('bodyField');

  /**
   * Property lastField
   *
   * @description
   * Text that had the focus last: a variable goes to its caret.
   *
   * @type {TextKey | null}
   */
  private lastField: TextKey | null = null;

  /**
   * Property sentValues
   * @readonly
   *
   * @description
   * Values of the last submission, to keep a server error on its field until that value changes.
   *
   * @type {WritableSignal<MailTemplateFormValues | null>}
   */
  private readonly sentValues: WritableSignal<MailTemplateFormValues | null> =
    signal<MailTemplateFormValues | null>(null);

  /**
   * Property model
   * @readonly
   *
   * @description
   * Form model.
   *
   * @type {WritableSignal<MailTemplateFormValues>}
   */
  private readonly model: WritableSignal<MailTemplateFormValues> = signal<MailTemplateFormValues>({
    name: '',
    enabled: true,
    subject: { fr: '', en: '' },
    body: { fr: '', en: '' },
  });

  /**
   * Property mailForm
   * @readonly
   *
   * @description
   * Signal Form over the model with the rules of the service. The fields that the kind does not show are not
   * checked.
   *
   * @type {FieldTree<MailTemplateFormValues, string | number, 'writable'>}
   */
  protected readonly mailForm: FieldTree<MailTemplateFormValues, string | number, 'writable'> =
    form(this.model, (path): void => {
      validate(path.name, ({ value }): FormError => {
        if (this.kind() !== 'reply') return null;
        const name: string = value().trim();
        if (name === '')
          return {
            kind: 'required',
            message: $localize`:@@admin.mails.form.error.name:Donnez un nom à ce modèle.`,
          };
        return (
          this.lengthError(name, MAIL_TEXT_LIMITS.name) ??
          this.serverError('name', value(), this.sentValues()?.name)
        );
      });
      for (const key of ['subject', 'body'] as const) {
        for (const locale of ['fr', 'en'] as const) {
          validate(path[key][locale], ({ value }): FormError => {
            if (locale === 'en' && !this.translated()) return null;
            const text: string = value().trim();
            if (text === '')
              return { kind: 'required', message: this.requiredMessage(key, locale) };
            return (
              this.lengthError(text, MAIL_TEXT_LIMITS[key]) ??
              this.variableError(text) ??
              this.serverError(`${key}.${locale}`, value(), this.sentValues()?.[key][locale])
            );
          });
        }
      }
    });

  /**
   * Property refused
   * @readonly
   *
   * @description
   * Whether a save met errors that are not all corrected yet. Nothing shows above the form before that.
   *
   * @type {WritableSignal<boolean>}
   */
  private readonly refused: WritableSignal<boolean> = refusedSave((): boolean =>
    this.mailForm().invalid(),
  );

  /**
   * Property translated
   * @readonly
   *
   * @description
   * Whether the mail has an English text: all but the notification, that only the owner reads.
   *
   * @type {Signal<boolean>}
   */
  protected readonly translated: Signal<boolean> = computed<boolean>(
    (): boolean => this.kind() !== 'notification',
  );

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
    this.mailForm().dirty(),
  );

  /**
   * Property text
   * @readonly
   *
   * @description
   * Text on screen, saved or not, for the preview and the test.
   *
   * @type {Signal<MailPreviewText>}
   */
  public readonly text: Signal<MailPreviewText> = computed<MailPreviewText>((): MailPreviewText => {
    const locale: ContentLocale = this.shown();
    const subject: FieldState<string, string | number> = this.mailForm.subject[locale]();
    const body: FieldState<string, string | number> = this.mailForm.body[locale]();
    return {
      locale,
      subject: subject.value(),
      body: body.value(),
      valid: !subject.invalid() && !body.invalid(),
    };
  });

  /**
   * Property localeStates
   * @readonly
   *
   * @description
   * State of each language for the switch of the page.
   *
   * @type {Signal<Readonly<Record<ContentLocale, LocaleFieldState>>>}
   */
  protected readonly localeStates: Signal<Readonly<Record<ContentLocale, LocaleFieldState>>> =
    computed<Readonly<Record<ContentLocale, LocaleFieldState>>>(
      (): Readonly<Record<ContentLocale, LocaleFieldState>> =>
        localeFieldStates((locale: ContentLocale): LocaleFieldReading => ({
          error:
            this.textError('subject', locale) !== null || this.textError('body', locale) !== null,
          empty: this.textLength('subject', locale) === 0 || this.textLength('body', locale) === 0,
        })),
    );

  /**
   * Property summary
   * @readonly
   *
   * @description
   * Message above the form once a submission found errors.
   *
   * @type {Signal<string | null>}
   */
  protected readonly summary: Signal<string | null> = computed<string | null>((): string | null => {
    if (!this.refused()) return null;
    return this.translated()
      ? $localize`:@@admin.mails.form.summary:Corrigez les champs signalés, en français et en anglais, avant d’enregistrer.`
      : $localize`:@@admin.mails.form.summary.single:Corrigez les champs signalés avant d’enregistrer.`;
  });
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Resets the form, and forgets the last submission, whenever new values arrive; shows the fields refused by the
   * service in the language in error.
   */
  public constructor() {
    effect((): void => {
      const values: MailTemplateFormValues = this.values();
      untracked((): void => {
        this.reset(values);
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
   * Emits the values when valid; otherwise shows every error and opens the language in error.
   */
  public submit(): void {
    if (this.pending()) return;
    if (this.mailForm().invalid()) {
      this.revealErrors();
      return;
    }
    const values: MailTemplateFormValues = structuredClone(this.model());
    this.sentValues.set(values);
    this.submitted.emit(structuredClone(values));
  }

  /**
   * Method focus
   * @method focus
   *
   * @description
   * Takes the focus of a button of the page that its own action removes.
   */
  public focus(): void {
    this.host.querySelector<HTMLFormElement>('form')?.focus();
  }

  /**
   * Method onSubmit
   * @method onSubmit
   *
   * @description
   * Native submission (Enter in a field of one line, « Enregistrer »).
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
      title: $localize`:@@admin.mails.confirm.discard.title:Abandonner les modifications\u00a0?`,
      description: $localize`:@@admin.mails.confirm.changesLost:Les modifications de ce mail seront perdues.`,
      confirmLabel: $localize`:@@admin.mails.confirm.discard.confirm:Abandonner`,
      cancelLabel: $localize`:@@admin.mails.confirm.keepEditing:Continuer la modification`,
      tone: 'danger',
    });
    if (!accepted || this.pending()) return;
    this.reset(this.values());
  }

  /**
   * Method entered
   * @method entered
   *
   * @description
   * Remembers the text that takes the focus.
   *
   * @param {TextKey} key - Its text.
   */
  protected entered(key: TextKey): void {
    this.lastField = key;
  }

  /**
   * Method insert
   * @method insert
   *
   * @description
   * Inserts a variable at the caret of the text used last, or at the end of the message.
   *
   * @param {string} variable - Variable to insert.
   */
  protected insert(variable: string): void {
    const field: HTMLInputElement | HTMLTextAreaElement =
      this.lastField === 'subject'
        ? this.subjectField().nativeElement
        : this.bodyField().nativeElement;
    if (this.lastField === null) field.setSelectionRange(field.value.length, field.value.length);
    insertText(field, variableCode(variable));
  }

  /**
   * Method nameError
   * @method nameError
   *
   * @description
   * Visible error of the name.
   *
   * @returns {string | null} Message, or `null`.
   */
  protected nameError(): string | null {
    return this.visibleError(this.mailForm.name());
  }

  /**
   * Method textError
   * @method textError
   *
   * @description
   * Visible error of a text in a language.
   *
   * @param {TextKey} key - Text.
   * @param {ContentLocale} locale - Language.
   *
   * @returns {string | null} Message, or `null`.
   */
  protected textError(key: TextKey, locale: ContentLocale): string | null {
    return this.visibleError(this.mailForm[key][locale]());
  }

  /**
   * Method textLength
   * @method textLength
   *
   * @description
   * Trimmed length of a text, for its counter.
   *
   * @param {TextKey} key - Text.
   * @param {ContentLocale} locale - Language.
   *
   * @returns {number} Length.
   */
  protected textLength(key: TextKey, locale: ContentLocale): number {
    return this.mailForm[key][locale]().value().trim().length;
  }

  /**
   * Method fieldName
   * @method fieldName
   *
   * @description
   * Accessible name of a text: its label, with its language when the mail has two.
   *
   * @param {TextKey} key - Text.
   *
   * @returns {string} Name.
   */
  protected fieldName(key: TextKey): string {
    const label: string = this.textLabels[key];
    return this.translated() ? localizedFieldName(label, this.shown()) : label;
  }

  /**
   * Method describedBy
   * @method describedBy
   *
   * @description
   * `aria-describedby` of a text: its error, then its counter.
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
   * Method reset
   * @method reset
   *
   * @description
   * Starts again from the values given, without a trace of what was typed or refused.
   *
   * @param {MailTemplateFormValues} values - Values to show.
   */
  private reset(values: MailTemplateFormValues): void {
    this.mailForm().reset(structuredClone(values));
    this.refused.set(false);
  }

  /**
   * Method revealErrors
   * @method revealErrors
   *
   * @description
   * Shows every error, moves the page to the other language when only that one holds an error, then focuses the
   * first field in error.
   */
  private revealErrors(): void {
    this.mailForm().markAsTouched();
    this.refused.set(this.mailForm().invalid());
    const invalid = (locale: ContentLocale): boolean =>
      this.mailForm.subject[locale]().invalid() || this.mailForm.body[locale]().invalid();
    const current: ContentLocale = this.shown();
    const other: ContentLocale = current === 'fr' ? 'en' : 'fr';
    if (!this.mailForm.name().invalid() && !invalid(current) && invalid(other))
      this.shown.set(other);
    focusFirstError(this.host, this.injector);
  }

  /**
   * Method visibleError
   * @method visibleError
   *
   * @description
   * Error of a field once it was left.
   *
   * @param {FieldState<string, string | number>} state - Field.
   *
   * @returns {string | null} Message, or `null`.
   */
  private visibleError(state: FieldState<string, string | number>): string | null {
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  /**
   * Method requiredMessage
   * @method requiredMessage
   *
   * @description
   * Error of an empty text.
   *
   * @param {TextKey} key - Text.
   * @param {ContentLocale} locale - Language.
   *
   * @returns {string} Message.
   */
  private requiredMessage(key: TextKey, locale: ContentLocale): string {
    if (locale === 'en')
      return key === 'subject'
        ? $localize`:@@admin.mails.form.error.subject.en:Écrivez l’objet en anglais.`
        : $localize`:@@admin.mails.form.error.body.en:Écrivez le message en anglais.`;
    return key === 'subject'
      ? $localize`:@@admin.mails.form.error.subject.fr:Écrivez l’objet en français.`
      : $localize`:@@admin.mails.form.error.body.fr:Écrivez le message en français.`;
  }

  /**
   * Method lengthError
   * @method lengthError
   *
   * @description
   * Error of a text over its bound.
   *
   * @param {string} text - Trimmed text.
   * @param {number} max - Bound.
   *
   * @returns {FormError} Error, or `null`.
   */
  private lengthError(text: string, max: number): FormError {
    return text.length > max
      ? {
          kind: 'maxLength',
          message: $localize`:@@admin.mails.form.error.maxLength:${max}:max: caractères maximum.`,
        }
      : null;
  }

  /**
   * Method variableError
   * @method variableError
   *
   * @description
   * Error of a text that holds an unknown variable, or a pair of braces without its other half.
   *
   * @param {string} text - Text.
   *
   * @returns {FormError} Error, or `null`.
   */
  private variableError(text: string): FormError {
    const code: string | null = unknownVariable(text, this.variables());
    if (code === null) return null;
    return {
      kind: 'variable',
      message:
        code.length > 2
          ? $localize`:@@admin.mails.form.error.variable:${code}:code: n’existe pas pour ce mail. Utilisez les boutons sous le message.`
          : $localize`:@@admin.mails.form.error.braces:Il manque des accolades autour d’une variable. Utilisez les boutons sous le message.`,
    };
  }

  /**
   * Method serverError
   * @method serverError
   *
   * @description
   * Error of the service on a field while its value is still the one sent. Its own words are for a developer.
   *
   * @param {string} field - Path of the field.
   * @param {string} value - Current value.
   * @param {string | undefined} sent - Value of the last submission.
   *
   * @returns {FormError} Error, or `null`.
   */
  private serverError(field: string, value: string, sent: string | undefined): FormError {
    return value === sent &&
      this.serverErrors().some((error: ServerFieldError): boolean => error.field === field)
      ? {
          kind: 'server',
          message: $localize`:@@admin.mails.form.error.server:Le serveur a refusé ce texte.`,
        }
      : null;
  }
  // #endregion
}

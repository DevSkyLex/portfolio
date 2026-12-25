import {
  type InputSignal,
  type InputSignalWithTransform,
  type OutputEmitterRef,
  type Signal,
  type WritableSignal,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
} from '@angular/core';
import {
  type FieldState,
  type FieldTree,
  FormField,
  email,
  form,
  maxLength,
  minLength,
  required,
  submit,
  validate,
  type ValidationError,
} from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { CONTACT_FORM_LIMITS } from '@vfortin/contact-web-data-access';
import type { ContactFormServerError } from '@internal/contact-web-feature/lib/ui/forms/contact-form/models/contact-form-server-error.interface';
import {
  ButtonDirective,
  FieldComponent,
  InputDirective,
  SelectComponent,
  SelectOptionComponent,
  TextareaDirective,
  ToastService,
} from '@vfortin/ui';
import { CONTACT_FORM_FIELDS } from '@internal/contact-web-feature/lib/ui/forms/contact-form/constants/contact-form-fields.constants';
import { CONTACT_FORM_MESSAGES } from '@internal/contact-web-feature/lib/ui/forms/contact-form/constants/contact-form-messages.constants';
import { EMPTY_CONTACT_FORM } from '@internal/contact-web-feature/lib/ui/forms/contact-form/constants/empty-contact-form.constants';
import type { ContactFormFieldName } from '@internal/contact-web-feature/lib/ui/forms/contact-form/models/contact-form-field-name.type';
import type { ContactFormSubject } from '@internal/contact-web-feature/lib/ui/forms/contact-form/models/contact-form-subject.type';
import type { ContactFormTexts } from '@internal/contact-web-feature/lib/ui/forms/contact-form/models/contact-form-texts.interface';
import type {
  ContactFormDraft,
  ContactFormValues,
} from '@internal/contact-web-feature/lib/ui/forms/contact-form/models/contact-form-values.model';
import type { ContactSubjectOption } from '@internal/contact-web-feature/lib/ui/forms/contact-form/models/contact-subject-option.interface';
import { CONTACT_SUBJECT_OPTIONS } from '@internal/contact-web-feature/lib/ui/forms/contact-form/options/contact-subject-options.constants';

/**
 * Constant FAILED_TOAST
 * @const FAILED_TOAST
 *
 * @description
 * Id of the toast of a refused submission: there is one at a time.
 *
 * @type {string}
 */
const FAILED_TOAST: string = 'contact-form';

/**
 * Function CONTACT_FAILED_TITLE
 *
 * @description
 * Title of the toast of a refused submission, localized at call time.
 *
 * @returns {string} Localized title.
 */
const CONTACT_FAILED_TITLE: () => string = (): string =>
  $localize`:@@contact.notSent:Le message n’est pas parti.`;

/**
 * Component ContactFormComponent
 * @class ContactFormComponent
 *
 * @description
 * Public contact form: owns its Signal Form and the invisible honeypot (D15); a refused submission
 * is reported in a toast, the fields to fix keeping their own messages.
 * Valid values leave through `submitted`; the section sends them and returns the server field errors,
 * which stay on their fields until the value changes.
 */
@Component({
  selector: 'contact-form',
  imports: [
    ButtonDirective,
    FieldComponent,
    FormField,
    InputDirective,
    RouterLink,
    SelectComponent,
    SelectOptionComponent,
    TextareaDirective,
  ],
  templateUrl: './contact-form.component.html',
  host: {
    '(pointerdown)': 'pressed.set(true)',
    '(document:pointerup)': 'pressed.set(false)',
    '(document:pointercancel)': 'pressed.set(false)',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactFormComponent {
  // #region Properties
  /**
   * Property pending
   * @readonly
   *
   * @description
   * Whether the message is being sent; the submit button shows the progress and is disabled.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly pending: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property failure
   * @readonly
   *
   * @description
   * Message of a whole-request failure (rate limit, network), reported in a toast when no field is to
   * be corrected.
   *
   * @type {InputSignal<string | null>}
   */
  public readonly failure: InputSignal<string | null> = input<string | null>(null);

  /**
   * Property serverErrors
   * @readonly
   *
   * @description
   * Field errors returned by the API for the last submitted values.
   *
   * @type {InputSignal<readonly ContactFormServerError[]>}
   */
  public readonly serverErrors: InputSignal<readonly ContactFormServerError[]> = input<
    readonly ContactFormServerError[]
  >([]);

  /**
   * Property texts
   * @readonly
   *
   * @description
   * Texts of the owner, `null` when they gave none.
   *
   * @type {InputSignal<ContactFormTexts | null>}
   */
  public readonly texts: InputSignal<ContactFormTexts | null> = input<ContactFormTexts | null>(
    null,
  );

  /**
   * Property submitted
   * @readonly
   *
   * @description
   * Valid form values, emitted on submission.
   *
   * @type {OutputEmitterRef<ContactFormValues>}
   */
  public readonly submitted: OutputEmitterRef<ContactFormValues> = output<ContactFormValues>();

  /**
   * Property host
   * @readonly
   *
   * @description
   * Form host element used to focus the first invalid control.
   *
   * @type {ElementRef<HTMLElement>}
   */
  private readonly host: ElementRef<HTMLElement> = inject<ElementRef<HTMLElement>>(ElementRef);

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Current injector passed to `afterNextRender` for safe focus scheduling.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);

  /**
   * Property limits
   * @readonly
   *
   * @description
   * Contract-aligned field lengths used by validation and message length display.
   *
   * @type {typeof CONTACT_FORM_LIMITS}
   */
  protected readonly limits: typeof CONTACT_FORM_LIMITS = CONTACT_FORM_LIMITS;

  /**
   * Property subjects
   * @readonly
   *
   * @description
   * Subject choices offered in the select, under the names of the owner; what the form sends does not change.
   *
   * @type {Signal<readonly ContactSubjectOption[]>}
   */
  protected readonly subjects: Signal<readonly ContactSubjectOption[]> = computed<
    readonly ContactSubjectOption[]
  >((): readonly ContactSubjectOption[] => {
    const texts: ContactFormTexts | null = this.texts();
    if (texts === null) return CONTACT_SUBJECT_OPTIONS;
    const labels: Readonly<Record<ContactFormSubject, string | null>> = {
      job: texts.subjectJob,
      project: texts.subjectProject,
      other: texts.subjectOther,
    };
    return CONTACT_SUBJECT_OPTIONS.map(({ value, label }: ContactSubjectOption) => ({
      value,
      label: labels[value] ?? label,
    }));
  });

  /** Label of the button of the site, which the one of the owner replaces. */
  protected readonly sendLabel: string = $localize`:@@contact.send:Envoyer le message`;

  /**
   * Property toasts
   * @readonly
   *
   * @description
   * Catalogue toasts; the site layout mounts the toaster that shows them.
   *
   * @type {ToastService}
   */
  private readonly toasts: ToastService = inject<ToastService>(ToastService);

  /**
   * Property sentValues
   * @readonly
   *
   * @description
   * Values of the last submission, against which server field errors are matched.
   *
   * @type {WritableSignal<ContactFormDraft | null>}
   */
  private readonly sentValues: WritableSignal<ContactFormDraft | null> =
    signal<ContactFormDraft | null>(null);

  /**
   * Property model
   * @readonly
   *
   * @description
   * Form values, blank at creation; the section recreates the form for a new message.
   *
   * @type {WritableSignal<ContactFormDraft>}
   */
  private readonly model: WritableSignal<ContactFormDraft> = signal<ContactFormDraft>({
    ...EMPTY_CONTACT_FORM,
  });

  /**
   * Property contactForm
   * @readonly
   *
   * @description
   * Signal Forms tree with the contact contract's required fields and text length constraints, plus
   * the server field errors of the last submission.
   *
   * @type {FieldTree<ContactFormDraft>}
   */
  protected readonly contactForm: FieldTree<ContactFormDraft> = form(this.model, (path) => {
    required(path.name, { message: CONTACT_FORM_MESSAGES.name });
    maxLength(path.name, CONTACT_FORM_LIMITS.name, { message: CONTACT_FORM_MESSAGES.name });
    required(path.email, { message: CONTACT_FORM_MESSAGES.email });
    email(path.email, { message: CONTACT_FORM_MESSAGES.email });
    maxLength(path.email, CONTACT_FORM_LIMITS.email, { message: CONTACT_FORM_MESSAGES.email });
    required(path.subject, { message: CONTACT_FORM_MESSAGES.subject });
    required(path.message, { message: CONTACT_FORM_MESSAGES.message });
    minLength(path.message, CONTACT_FORM_LIMITS.messageMin, {
      message: CONTACT_FORM_MESSAGES.message,
    });
    maxLength(path.message, CONTACT_FORM_LIMITS.messageMax, {
      message: CONTACT_FORM_MESSAGES.message,
    });
    for (const name of CONTACT_FORM_FIELDS) {
      validate(path[name], ({ value }) => this.serverError(name, value()));
    }
  });

  /**
   * Property attempted
   * @readonly
   *
   * @description
   * Whether submission has been attempted; when true, validation errors show on untouched fields.
   *
   * @type {WritableSignal<boolean>}
   */
  private readonly attempted: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property pressed
   * @readonly
   *
   * @description
   * Whether a pointer is held down inside the form, from `pointerdown` until it is released anywhere.
   *
   * @type {WritableSignal<boolean>}
   */
  protected readonly pressed: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property visibleErrors
   * @readonly
   *
   * @description
   * Visible first error of each field, frozen while a pointer is held inside the form. Pressing the
   * submit button blurs the last field, which reveals its error and grows the form above the button;
   * rendered before the release, that shift moves the button away from the pointer and the click lands
   * on the form instead, so nothing is submitted. The errors catch up on release, before the click.
   *
   * @type {Signal<Readonly<Record<ContactFormFieldName, string | null>>>}
   */
  private readonly visibleErrors: Signal<Readonly<Record<ContactFormFieldName, string | null>>> =
    linkedSignal<
      { pressed: boolean; errors: Readonly<Record<ContactFormFieldName, string | null>> },
      Readonly<Record<ContactFormFieldName, string | null>>
    >({
      source: () => ({
        pressed: this.pressed(),
        errors: Object.fromEntries(
          CONTACT_FORM_FIELDS.map((name) => [name, this.fieldError(name)]),
        ) as Record<ContactFormFieldName, string | null>,
      }),
      computation: ({ pressed, errors }, previous) =>
        pressed && previous ? previous.value : errors,
    });

  /**
   * Property length
   * @readonly
   *
   * @description
   * Current message character count displayed next to the message field.
   *
   * @type {Signal<number>}
   */
  protected readonly length: Signal<number> = computed<number>(() => this.model().message.length);
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Reports a refused submission in a toast: the fields the server flagged (focusing the first one),
   * or the whole-request failure when no field is to be corrected.
   */
  public constructor() {
    effect(() => {
      const fields: number = new Set(
        this.serverErrors()
          .map((error) => error.field)
          .filter((field) => this.isField(field)),
      ).size;
      if (fields > 0) {
        untracked(() => this.reportInvalid(fields));
        this.focusFirstError();
      }
    });
    effect(() => {
      const failure: string | null = this.failure();
      if (failure && !this.serverErrors().some((error) => this.isField(error.field))) {
        untracked(() =>
          this.toasts.error(CONTACT_FAILED_TITLE(), { id: FAILED_TOAST, description: failure }),
        );
      }
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method error
   * @method error
   *
   * @description
   * Returns the field's visible error, held unchanged while a pointer is pressed in the form.
   *
   * @param {ContactFormFieldName} name - Contact form field whose validation state is queried.
   *
   * @returns {string | null} Visible first error, or `null` while the field should remain quiet.
   */
  protected error(name: ContactFormFieldName): string | null {
    return this.visibleErrors()[name];
  }

  /**
   * Method fieldError
   * @method fieldError
   *
   * @description
   * Returns the first validation message only after a submission attempt or field interaction.
   *
   * @param {ContactFormFieldName} name - Contact form field whose validation state is queried.
   *
   * @returns {string | null} First error, or `null` while the field should remain quiet.
   */
  private fieldError(name: ContactFormFieldName): string | null {
    const state: FieldState<string | null, string> = this.contactForm[name]();
    if (!this.attempted() && !state.touched()) {
      return null;
    }
    return state.errors()[0]?.message ?? null;
  }

  /**
   * Method describedBy
   * @method describedBy
   *
   * @description
   * Selects the field's error id when invalid.
   *
   * @param {ContactFormFieldName} name - Contact form field whose accessible description is requested.
   *
   * @returns {string | null} Id referenced by `aria-describedby`, or `null` when none applies.
   */
  protected describedBy(name: ContactFormFieldName): string | null {
    return this.error(name) ? `contact-${name}-error` : null;
  }

  /** Writes the subject picked in the select. */
  protected choose(subject: ContactFormSubject | null): void {
    this.contactForm.subject().value.set(subject);
  }

  /**
   * Method send
   * @method send
   *
   * @description
   * Validates the form and emits its values, or focuses the first invalid control.
   *
   * @param {Event} event - Native submit event to prevent from performing browser navigation.
   *
   * @returns {Promise<void>} Resolves once the values are emitted or the focus is scheduled.
   */
  protected async send(event: Event): Promise<void> {
    event.preventDefault();
    this.attempted.set(true);
    await submit(this.contactForm, {
      action: async () => {
        const { subject, ...values }: ContactFormDraft = this.model();
        if (subject === null) return;
        // A new attempt: the report of the previous one would stay beside its result.
        this.toasts.dismiss(FAILED_TOAST);
        this.sentValues.set({ ...values, subject });
        this.submitted.emit({ ...values, subject });
      },
      onInvalid: () => {
        this.reportInvalid(
          CONTACT_FORM_FIELDS.filter((name) => this.contactForm[name]().errors().length > 0).length,
        );
        this.focusFirstError();
      },
    });
  }

  /**
   * Method serverError
   * @method serverError
   *
   * @description
   * Server error of a field while it still holds the submitted value, with the localized message of
   * that field rather than the API wording.
   *
   * @param {ContactFormFieldName} name - Field validated.
   * @param {unknown} value - Current value of the field.
   *
   * @returns {ValidationError.WithoutFieldTree | null} The error, or `null` once the value changed.
   */
  private serverError(
    name: ContactFormFieldName,
    value: unknown,
  ): ValidationError.WithoutFieldTree | null {
    const sent: ContactFormDraft | null = this.sentValues();
    if (!sent || sent[name] !== value || !this.serverErrors().some((e) => e.field === name)) {
      return null;
    }
    return { kind: 'server', message: CONTACT_FORM_MESSAGES[name] };
  }

  /**
   * Method reportInvalid
   * @method reportInvalid
   *
   * @description
   * Shows the error toast of a submission held back by fields to fix, replacing the previous one.
   *
   * @param {number} count - Number of fields to fix.
   */
  private reportInvalid(count: number): void {
    this.toasts.error(CONTACT_FAILED_TITLE(), {
      id: FAILED_TOAST,
      description:
        count === 1
          ? $localize`:@@contact.invalid.one:Un champ est à corriger dans le formulaire.`
          : $localize`:@@contact.invalid.many:${count}:INTERPOLATION: champs sont à corriger dans le formulaire.`,
    });
  }

  /**
   * Method isField
   * @method isField
   *
   * @description
   * Whether a server error names one of the form's fields.
   *
   * @param {string} field - Field named by the API.
   *
   * @returns {boolean} `true` for a known contact field.
   */
  private isField(field: string): boolean {
    return (CONTACT_FORM_FIELDS as readonly string[]).includes(field);
  }

  /**
   * Method focusFirstError
   * @method focusFirstError
   *
   * @description
   * Moves focus to the first control marked invalid, after the next render.
   */
  private focusFirstError(): void {
    afterNextRender(
      () => this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      { injector: this.injector },
    );
  }
  // #endregion
}

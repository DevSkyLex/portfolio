import {
  type InputSignal,
  type OutputEmitterRef,
  type Signal,
  type WritableSignal,
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  type FieldTree,
  FormField,
  form,
  pattern,
  required,
  submit,
  validate,
} from '@angular/forms/signals';
import {
  ButtonDirective,
  DialogFooterDirective,
  FieldComponent,
  InputOtpComponent,
  InputOtpGroupDirective,
  InputOtpSeparatorComponent,
  InputOtpSlotComponent,
  KbdDirective,
} from '@vfortin/ui';
import { ESCAPE_KEY } from '@internal/identity-web-feature/lib/constants/dialog-keys.constants';
import type { TwoFactorCodeFormValues } from '@internal/identity-web-feature/lib/ui/forms/two-factor-code-form/models/two-factor-code-form-values.model';

/**
 * Component TwoFactorCodeFormComponent
 * @class TwoFactorCodeFormComponent
 *
 * @description
 * Last enrollment step (D17): the six-digit code generated from the pending secret, which activates
 * it. It replaces the password step in the open dialog, so it takes the focus when it appears. The
 * page's refusal (`codeError`) stays on the field until the code is edited.
 */
@Component({
  selector: 'identity-two-factor-code-form',
  imports: [
    ButtonDirective,
    DialogFooterDirective,
    FieldComponent,
    FormField,
    InputOtpComponent,
    InputOtpGroupDirective,
    InputOtpSeparatorComponent,
    InputOtpSlotComponent,
    KbdDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './two-factor-code-form.component.html',
})
export class TwoFactorCodeFormComponent {
  // #region Properties
  /**
   * Property pending
   * @readonly
   *
   * @description
   * Whether the page is waiting for the identity service; a submission meanwhile emits nothing.
   *
   * @type {InputSignal<boolean>}
   */
  public readonly pending: InputSignal<boolean> = input<boolean>(false);

  /**
   * Property codeError
   * @readonly
   *
   * @description
   * Server refusal of the last submitted code, or `null`.
   *
   * @type {InputSignal<string | null>}
   */
  public readonly codeError: InputSignal<string | null> = input<string | null>(null);

  /**
   * Property submitted
   * @readonly
   *
   * @description
   * Emits the code when a valid form is submitted.
   *
   * @type {OutputEmitterRef<TwoFactorCodeFormValues>}
   */
  public readonly submitted: OutputEmitterRef<TwoFactorCodeFormValues> =
    output<TwoFactorCodeFormValues>();

  /**
   * Property cancelled
   * @readonly
   *
   * @description
   * Emits when the administrator gives up the enrollment.
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly cancelled: OutputEmitterRef<void> = output<void>();

  /**
   * Property otp
   * @readonly
   *
   * @description
   * Code field, focused when the step appears.
   *
   * @type {Signal<InputOtpComponent>}
   */
  private readonly otp: Signal<InputOtpComponent> = viewChild.required(InputOtpComponent);

  /**
   * Property escapeKey
   * @readonly
   *
   * @description
   * Key cap of the cancelling button.
   *
   * @type {string}
   */
  protected readonly escapeKey: string = ESCAPE_KEY;

  /**
   * Property sent
   * @readonly
   *
   * @description
   * Last emitted code: the server refusal applies while the field still holds it.
   *
   * @type {WritableSignal<string | null>}
   */
  private readonly sent: WritableSignal<string | null> = signal<string | null>(null);

  /**
   * Property model
   * @readonly
   *
   * @description
   * Writable value of the form.
   *
   * @type {WritableSignal<TwoFactorCodeFormValues>}
   */
  private readonly model: WritableSignal<TwoFactorCodeFormValues> = signal<TwoFactorCodeFormValues>(
    { totp: '' },
  );

  /**
   * Property codeForm
   * @readonly
   *
   * @description
   * Signal Forms state: exactly six digits, plus the attached server refusal.
   */
  protected readonly codeForm: FieldTree<TwoFactorCodeFormValues, string | number, 'writable'> =
    form(this.model, (path) => {
      required(path.totp, {
        message: $localize`:@@admin.identity.validation.code:Saisissez les six chiffres du code.`,
      });
      pattern(path.totp, /^\d{6}$/, {
        message: $localize`:@@admin.identity.validation.code:Saisissez les six chiffres du code.`,
      });
      validate(path.totp, ({ value }) => {
        const message: string | null = this.codeError();
        return message !== null && value() === this.sent() ? { kind: 'server', message } : null;
      });
    });

  /**
   * Property error
   * @readonly
   *
   * @description
   * Message of the code field once touched.
   *
   * @type {Signal<string | null>}
   */
  protected readonly error: Signal<string | null> = computed<string | null>(() =>
    this.codeForm.totp().touched() ? (this.codeForm.totp().errors()[0]?.message ?? null) : null,
  );
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Focuses the code field once the step is rendered.
   */
  public constructor() {
    afterNextRender(() => this.otp().focus());
  }
  // #endregion

  // #region Methods
  /**
   * Method submit
   * @method submit
   *
   * @description
   * Sent by the button or as soon as the sixth digit is in: validates the code and emits it unless
   * the page is already waiting.
   *
   * @param {Event} event - Native submit event, absent when the code field completes.
   *
   * @returns {Promise<void>} Resolves once the submission is handled.
   */
  protected async submit(event?: Event): Promise<void> {
    event?.preventDefault();
    if (this.pending()) {
      return;
    }
    await submit(this.codeForm, {
      action: async () => {
        this.sent.set(this.model().totp);
        this.submitted.emit(this.model());
      },
    });
  }
  // #endregion
}

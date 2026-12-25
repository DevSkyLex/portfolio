import {
  type InputSignal,
  type ModelSignal,
  type OutputEmitterRef,
  type Signal,
  type TemplateRef,
  type WritableSignal,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  FormField,
  form,
  readonly,
  validate,
  type FieldState,
  type FieldTree,
} from '@angular/forms/signals';
import { NgIcon } from '@ng-icons/core';
import { lucideCircleAlert, lucideReply, lucideSend } from '@ng-icons/lucide';
import {
  MAIL_TEXT_LIMITS,
  toReplyDraft,
  type AdminMailSettings,
  type AdminMailTemplate,
  type AdminMessage,
  type ReplyDraft,
  type ReplyVariables,
  type StoreError,
} from '@vfortin/contact-web-data-access';
import {
  ALERT_IMPORTS,
  AvatarDirective,
  AvatarFallbackDirective,
  ButtonDirective,
  ConfirmDialogService,
  FieldComponent,
  InputDirective,
  KbdDirective,
  ModifierKeyService,
  MotionService,
  SelectComponent,
  SelectOptionComponent,
  SpinnerComponent,
  focusFirstError,
  restoreFocus,
} from '@vfortin/ui';
import type { ReplyFormValues } from '@internal/contact-web-feature-admin/lib/ui/forms/reply-form/models/reply-form-values.model';
import { mailAddress } from '@internal/contact-web-feature-admin/lib/utils/mail-address/mail-address.utils';
import { replySubject } from '@internal/contact-web-feature-admin/lib/utils/reply-subject/reply-subject.utils';

/**
 * Type FormError
 * @type FormError
 *
 * @description
 * Validation error of a field, or none.
 */
type FormError = { kind: string; message: string } | null;

/**
 * Component ReplyFormComponent
 * @class ReplyFormComponent
 *
 * @description
 * Reply being written, at the end of the conversation and in the form it will take there once sent: to whom and
 * from which address it leaves, a template to start from, the subject and the text. The values are a two-way
 * model, since the page keeps them for each message. It emits; the page sends, and says here what was refused
 * while the text stays. Its actions are a template that the pane keeps in view.
 */
@Component({
  selector: 'contact-reply-form',
  imports: [
    ALERT_IMPORTS,
    AvatarDirective,
    AvatarFallbackDirective,
    ButtonDirective,
    FieldComponent,
    FormField,
    InputDirective,
    KbdDirective,
    NgIcon,
    SelectComponent,
    SelectOptionComponent,
    SpinnerComponent,
  ],
  templateUrl: './reply-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class ReplyFormComponent {
  // #region Properties
  /**
   * Property values
   * @readonly
   *
   * @description
   * Text being written, kept by the page.
   *
   * @type {ModelSignal<ReplyFormValues>}
   */
  public readonly values: ModelSignal<ReplyFormValues> = model<ReplyFormValues>({
    template: null,
    subject: '',
    body: '',
  });

  /**
   * Property message
   * @readonly
   *
   * @description
   * Message answered: its sender and the language of the reply.
   *
   * @type {InputSignal<AdminMessage>}
   */
  public readonly message: InputSignal<AdminMessage> = input.required<AdminMessage>();

  /**
   * Property settings
   * @readonly
   *
   * @description
   * Addresses of the mails, `null` until they are read.
   *
   * @type {InputSignal<AdminMailSettings | null>}
   */
  public readonly settings: InputSignal<AdminMailSettings | null> = input<AdminMailSettings | null>(
    null,
  );

  /**
   * Property templates
   * @readonly
   *
   * @description
   * Templates offered to start from.
   *
   * @type {InputSignal<readonly AdminMailTemplate[]>}
   */
  public readonly templates: InputSignal<readonly AdminMailTemplate[]> = input<
    readonly AdminMailTemplate[]
  >([]);

  /**
   * Property variables
   * @readonly
   *
   * @description
   * Values that fill a template for this message, `null` until they are read.
   *
   * @type {InputSignal<ReplyVariables | null>}
   */
  public readonly variables: InputSignal<ReplyVariables | null> = input<ReplyVariables | null>(
    null,
  );

  /**
   * Property preparing
   * @readonly
   *
   * @description
   * Whether the templates or their values are being read.
   *
   * @type {InputSignal<boolean>}
   */
  public readonly preparing: InputSignal<boolean> = input<boolean>(false);

  /**
   * Property unprepared
   * @readonly
   *
   * @description
   * Whether that reading failed: a reply can still be written by hand.
   *
   * @type {InputSignal<boolean>}
   */
  public readonly unprepared: InputSignal<boolean> = input<boolean>(false);

  /**
   * Property pending
   * @readonly
   *
   * @description
   * Whether the reply is being sent. The fields become read-only rather than disabled, which keeps the focus.
   *
   * @type {InputSignal<boolean>}
   */
  public readonly pending: InputSignal<boolean> = input<boolean>(false);

  /**
   * Property error
   * @readonly
   *
   * @description
   * Refusal of the last sending.
   *
   * @type {InputSignal<StoreError | null>}
   */
  public readonly error: InputSignal<StoreError | null> = input<StoreError | null>(null);

  /**
   * Property submitted
   * @readonly
   *
   * @description
   * Valid reply to send.
   *
   * @type {OutputEmitterRef<ReplyFormValues>}
   */
  public readonly submitted: OutputEmitterRef<ReplyFormValues> = output<ReplyFormValues>();

  /**
   * Property cancelled
   * @readonly
   *
   * @description
   * "Annuler" was pressed; the page asks before it drops a text.
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly cancelled: OutputEmitterRef<void> = output<void>();

  /**
   * Property prepareRequested
   * @readonly
   *
   * @description
   * The templates are asked for again after a failed reading.
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly prepareRequested: OutputEmitterRef<void> = output<void>();

  /**
   * Property labels
   * @readonly
   *
   * @description
   * Labels of the two fields.
   */
  protected readonly labels: { readonly subject: string; readonly body: string } = {
    subject: $localize`:@@admin.inbox.reply.subject:Objet`,
    body: $localize`:@@admin.inbox.reply.body:Message`,
  };

  /**
   * Property limits
   * @readonly
   *
   * @description
   * Longest subject and text accepted by the service.
   *
   * @type {typeof MAIL_TEXT_LIMITS}
   */
  protected readonly limits: typeof MAIL_TEXT_LIMITS = MAIL_TEXT_LIMITS;

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icons of the form.
   */
  protected readonly icons: {
    readonly error: typeof lucideCircleAlert;
    readonly reply: typeof lucideReply;
    readonly send: typeof lucideSend;
  } = { error: lucideCircleAlert, reply: lucideReply, send: lucideSend } as const;

  /**
   * Property modifier
   * @readonly
   *
   * @description
   * Names the key of the sending shortcut on this computer.
   *
   * @type {ModifierKeyService}
   */
  protected readonly modifier: ModifierKeyService = inject<ModifierKeyService>(ModifierKeyService);

  /**
   * Property host
   * @readonly
   *
   * @description
   * Form element brought into view, and searched for the first field in error.
   *
   * @type {HTMLElement}
   */
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Injector of the focus moves that wait for a rendering.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);

  /**
   * Property motion
   * @readonly
   *
   * @description
   * Says whether the pane may glide to the form (D60).
   *
   * @type {MotionService}
   */
  private readonly motion: MotionService = inject<MotionService>(MotionService);

  /**
   * Property confirmations
   * @readonly
   *
   * @description
   * Asks before a template replaces a text.
   *
   * @type {ConfirmDialogService}
   */
  private readonly confirmations: ConfirmDialogService =
    inject<ConfirmDialogService>(ConfirmDialogService);

  /**
   * Property body
   * @readonly
   *
   * @description
   * Field of the text, which takes the caret.
   *
   * @type {Signal<ElementRef<HTMLTextAreaElement>>}
   */
  private readonly body: Signal<ElementRef<HTMLTextAreaElement>> =
    viewChild.required<ElementRef<HTMLTextAreaElement>>('body');

  /**
   * Property actions
   * @readonly
   *
   * @description
   * "Annuler" and "Envoyer" with the refusal of the last sending, for the foot of the pane.
   *
   * @type {Signal<TemplateRef<unknown>>}
   */
  public readonly actions: Signal<TemplateRef<unknown>> =
    viewChild.required<TemplateRef<unknown>>('actions');

  /**
   * Property sentValues
   * @readonly
   *
   * @description
   * Values of the last sending: a server error stays on its field while the field still holds what was refused.
   *
   * @type {WritableSignal<ReplyFormValues | null>}
   */
  private readonly sentValues: WritableSignal<ReplyFormValues | null> =
    signal<ReplyFormValues | null>(null);

  /**
   * Property retried
   *
   * @description
   * Whether the templates are being read again from the form, whose button goes away.
   *
   * @type {boolean}
   */
  private retried: boolean = false;

  /**
   * Property replyForm
   * @readonly
   *
   * @description
   * Signal form over the kept values: the subject and the text are required and bounded.
   *
   * @type {FieldTree<ReplyFormValues, string | number, 'writable'>}
   */
  protected readonly replyForm: FieldTree<ReplyFormValues, string | number, 'writable'> = form(
    this.values,
    (path): void => {
      readonly(path, { when: (): boolean => this.pending() });
      validate(path.subject, ({ value }): FormError => this.problem('subject', value()));
      validate(path.body, ({ value }): FormError => this.problem('body', value()));
    },
  );

  /**
   * Property hint
   * @readonly
   *
   * @description
   * Where the visitor will answer: the inbox only receives the contact form of the site.
   *
   * @type {Signal<string | undefined>}
   */
  protected readonly hint: Signal<string | undefined> = computed<string | undefined>(
    (): string | undefined => {
      const settings: AdminMailSettings | null = this.settings();
      return settings
        ? $localize`:@@admin.inbox.reply.hint:Sa réponse arrivera dans votre messagerie, à ${mailAddress(settings.replyTo)}:address:.`
        : undefined;
    },
  );

  /**
   * Property address
   * @readonly
   *
   * @description
   * Address of a mailbox, without the name shown before it.
   *
   * @type {typeof mailAddress}
   */
  protected readonly address: typeof mailAddress = mailAddress;

  /**
   * Property length
   * @readonly
   *
   * @description
   * Characters of the text, counted as the service does.
   *
   * @type {Signal<number>}
   */
  protected readonly length: Signal<number> = computed<number>(
    (): number => this.values().body.trim().length,
  );

  /**
   * Property counted
   * @readonly
   *
   * @description
   * Whether the count shows: near the limit only.
   *
   * @type {Signal<boolean>}
   */
  protected readonly counted: Signal<boolean> = computed<boolean>(
    (): boolean => this.length() > this.limits.body * 0.9,
  );

  /**
   * Property refusal
   * @readonly
   *
   * @description
   * Why the reply did not leave, with what to do; `null` when nothing was refused or when the fields say it.
   *
   * @type {Signal<string | null>}
   */
  protected readonly refusal: Signal<string | null> = computed<string | null>((): string | null => {
    const error: StoreError | null = this.error();
    if (!error || error.fieldErrors.length > 0) return null;
    switch (error.status) {
      case 404:
        return $localize`:@@admin.inbox.reply.refusal.gone:Ce message a été supprimé. Copiez votre texte si vous voulez le garder.`;
      case 412:
        return $localize`:@@admin.inbox.reply.refusal.conflict:Le message a changé pendant que vous écriviez. Il vient d’être relu\u00a0: vérifiez-le, puis envoyez à nouveau.`;
      case 429:
        return $localize`:@@admin.inbox.reply.refusal.limit:Vous avez envoyé 30 réponses en une heure, la limite du site. Réessayez un peu plus tard.`;
      case null:
      default:
        return error.message;
    }
  });
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Shows the field that the service has refused, and gives the focus to the choice of templates once it is back.
   */
  public constructor() {
    effect((): void => {
      if ((this.error()?.fieldErrors.length ?? 0) > 0) {
        untracked((): void => this.revealErrors());
      }
    });
    effect((): void => {
      if (this.preparing() || !this.retried) return;
      this.retried = false;
      // The choice, or the same button when the reading failed again.
      restoreFocus(
        this.host,
        '#reply-template, [data-slot="reply-templates-failed"] button',
        this.injector,
      );
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method reveal
   * @method reveal
   *
   * @description
   * Brings the end of the form into view and puts the caret there, at the end of the text.
   */
  public reveal(): void {
    const field: HTMLTextAreaElement = this.body().nativeElement;
    this.host.scrollIntoView({
      block: 'end',
      behavior: this.motion.less() ? 'auto' : 'smooth',
    });
    field.focus({ preventScroll: true });
    field.setSelectionRange(field.value.length, field.value.length);
  }

  /**
   * Method submit
   * @method submit
   *
   * @description
   * Emits the reply when it is complete, and shows what is missing otherwise.
   */
  protected submit(): void {
    if (this.pending()) return;
    if (this.replyForm().invalid()) {
      this.revealErrors();
      return;
    }
    const values: ReplyFormValues = this.values();
    this.sentValues.set(values);
    this.submitted.emit(values);
  }

  /**
   * Method onSubmit
   * @method onSubmit
   *
   * @description
   * Native form submission.
   *
   * @param {Event} event - Submit event.
   */
  protected onSubmit(event: Event): void {
    event.preventDefault();
    this.submit();
  }

  /**
   * Method shortcut
   * @method shortcut
   *
   * @description
   * Sends with Ctrl+Enter or Cmd+Enter from any field.
   *
   * @param {KeyboardEvent} event - Key pressed in the form.
   */
  protected shortcut(event: KeyboardEvent): void {
    if (event.key !== 'Enter' || event.defaultPrevented || event.isComposing) return;
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    this.submit();
  }

  /**
   * Method toBody
   * @method toBody
   *
   * @description
   * Enter in the subject goes on to the text. The browser would submit the form, and so send the reply.
   *
   * @param {Event} event - Key pressed in the subject.
   */
  protected toBody(event: Event): void {
    event.preventDefault();
    this.body().nativeElement.focus();
  }

  /**
   * Method cancel
   * @method cancel
   *
   * @description
   * Asks the page to close the form, unless the reply is on its way.
   */
  protected cancel(): void {
    if (!this.pending()) this.cancelled.emit();
  }

  /**
   * Method prepare
   * @method prepare
   *
   * @description
   * Asks for the templates again after a failed reading.
   */
  protected prepare(): void {
    this.retried = true;
    this.prepareRequested.emit();
  }

  /**
   * Method choose
   * @method choose
   *
   * @description
   * Starts the reply from a template, in the language of the message, after confirmation when a text was typed.
   * The caret then waits at the top of the text, which is read from there.
   *
   * @param {string | null} id - Chosen template.
   *
   * @returns {Promise<void>} Resolves once the text is there, or the choice undone.
   */
  protected async choose(id: string | null): Promise<void> {
    const template: AdminMailTemplate | undefined = this.templates().find(
      (candidate: AdminMailTemplate): boolean => candidate.id === id,
    );
    const variables: ReplyVariables | null = this.variables();
    if (!template || !variables) return;
    const before: ReplyFormValues = this.values();
    // The list already shows the choice: the form follows, so that a refusal can take it back.
    this.values.set({ ...before, template: template.id });
    if (this.typed(before, variables) && !(await this.confirmReplacement(template))) {
      this.values.set(before);
      return;
    }
    this.values.set({
      template: template.id,
      ...toReplyDraft(template, this.message().locale, variables),
    });
    afterNextRender(
      {
        read: (): void => {
          const field: HTMLTextAreaElement = this.body().nativeElement;
          // The text has grown: the form follows as far as it fits, and its top comes first.
          this.host.scrollIntoView({ block: 'nearest' });
          field.setSelectionRange(0, 0);
          field.focus();
          field.scrollTop = 0;
        },
      },
      { injector: this.injector },
    );
  }

  /**
   * Method errorOf
   * @method errorOf
   *
   * @description
   * Error shown under a field once it was changed and left, or once the reply was refused: going from an empty text
   * to the list of the templates is no mistake.
   *
   * @param {'subject' | 'body'} field - Field.
   *
   * @returns {string | null} Message, or none.
   */
  protected errorOf(field: 'subject' | 'body'): string | null {
    const state: FieldState<string, string | number> = this.replyForm[field]();
    return state.touched() && state.dirty() ? (state.errors()[0]?.message ?? null) : null;
  }

  /**
   * Method confirmReplacement
   * @method confirmReplacement
   *
   * @description
   * Asks before a template takes the place of a typed text.
   *
   * @param {AdminMailTemplate} template - Chosen template.
   *
   * @returns {Promise<boolean>} Whether to replace the text.
   */
  private confirmReplacement(template: AdminMailTemplate): Promise<boolean> {
    return this.confirmations.confirm({
      title: $localize`:@@admin.inbox.reply.replace.title:Remplacer votre texte\u00a0?`,
      description: $localize`:@@admin.inbox.reply.replace.description:Le modèle «\u00a0${template.name}:name:\u00a0» prendra la place de l’objet et du message que vous avez écrits.`,
      confirmLabel: $localize`:@@admin.inbox.reply.replace.confirm:Remplacer`,
      cancelLabel: $localize`:@@admin.inbox.reply.replace.cancel:Garder mon texte`,
      tone: 'danger',
    });
  }

  /**
   * Method typed
   * @method typed
   *
   * @description
   * Whether a text holds something of the administrator: it is neither empty nor one of the texts that a reply
   * starts from, which can be taken again.
   *
   * @param {ReplyFormValues} values - Text to weigh.
   * @param {ReplyVariables} variables - Values that fill the templates.
   *
   * @returns {boolean} `true` for a text to ask about.
   */
  private typed(values: ReplyFormValues, variables: ReplyVariables): boolean {
    const subject: string = values.subject.trim();
    const body: string = values.body.trim();
    if (subject === '' && body === '') return false;
    const starts: readonly ReplyDraft[] = [
      { subject: replySubject(variables.subject), body: '' },
      ...this.templates().map((template: AdminMailTemplate): ReplyDraft =>
        toReplyDraft(template, this.message().locale, variables),
      ),
    ];
    return !starts.some(
      (start: ReplyDraft): boolean =>
        start.subject.trim() === subject && start.body.trim() === body,
    );
  }

  /**
   * Method revealErrors
   * @method revealErrors
   *
   * @description
   * Shows the errors and moves the focus to the first field in error.
   */
  private revealErrors(): void {
    this.replyForm().markAsTouched();
    this.replyForm.subject().markAsDirty();
    this.replyForm.body().markAsDirty();
    focusFirstError(this.host, this.injector);
  }

  /**
   * Method problem
   * @method problem
   *
   * @description
   * What a field lacks: a text, a shorter one, or another one when the service refused this very value.
   *
   * @param {'subject' | 'body'} field - Field.
   * @param {string} value - Current value.
   *
   * @returns {FormError} Error, or none.
   */
  private problem(field: 'subject' | 'body', value: string): FormError {
    const length: number = value.trim().length;
    if (length === 0) {
      return {
        kind: 'required',
        message:
          field === 'subject'
            ? $localize`:@@admin.inbox.reply.error.subjectRequired:Écrivez l’objet de votre réponse.`
            : $localize`:@@admin.inbox.reply.error.bodyRequired:Écrivez votre réponse.`,
      };
    }
    const max: number = this.limits[field];
    if (length > max) {
      return {
        kind: 'maxLength',
        message: $localize`:@@admin.inbox.reply.error.maxLength:${max}:max: caractères au maximum.`,
      };
    }
    const refused: boolean =
      this.sentValues()?.[field] === value &&
      (this.error()?.fieldErrors.some(({ field: path }): boolean => path === field) ?? false);
    return refused
      ? {
          kind: 'server',
          message:
            field === 'subject'
              ? $localize`:@@admin.inbox.reply.error.subjectRefused:Le service refuse cet objet. Modifiez-le, puis envoyez à nouveau.`
              : $localize`:@@admin.inbox.reply.error.bodyRefused:Le service refuse ce texte. Modifiez-le, puis envoyez à nouveau.`,
        }
      : null;
  }
  // #endregion
}

import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  ElementRef,
  Injector,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
  type InputSignalWithTransform,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  type AdminMailTemplate,
  AdminMailPreviewStore,
  type AdminMailPreviewStoreType,
  AdminMailStore,
  type AdminMailStoreType,
  type MailSample,
  type MailTemplateKind,
  type RenderedMail,
  type StoreError,
} from '@vfortin/contact-web-data-access';
import {
  ButtonDirective,
  ConfirmDialogService,
  FormAlertsComponent,
  modalOpen,
  PAGE_HEADER_IMPORTS,
  SkeletonDirective,
  TileDirective,
  ToastService,
  restoreFocus,
  savedId,
  type ContentLocale,
  type FormFailure,
} from '@vfortin/ui';
import { AUTOMATIC_MAIL_NAMES } from '@internal/contact-web-feature-admin/lib/constants/mail-kinds.constants';
import { NEW_MAIL_TEMPLATE } from '@internal/contact-web-feature-admin/lib/constants/mail-new-template.constants';
import {
  MAIL_COLUMNS,
  MAIL_PREVIEW_DELAY_MS,
} from '@internal/contact-web-feature-admin/lib/constants/mail-preview.constants';
import { REPLY_VARIABLES } from '@internal/contact-web-feature-admin/lib/constants/mail-variables.constants';
import { TEST_FAILURES } from '@internal/contact-web-feature-admin/lib/constants/test-failures.constants';
import type { MailPreviewText } from '@internal/contact-web-feature-admin/lib/models/mail-preview-text/mail-preview-text.interface';
import { MailPreviewComponent } from '@internal/contact-web-feature-admin/lib/ui/components/mail-preview/mail-preview.component';
import { MailTemplateFormComponent } from '@internal/contact-web-feature-admin/lib/ui/forms/mail-template-form/mail-template-form.component';
import type { MailTemplateFormValues } from '@internal/contact-web-feature-admin/lib/ui/forms/mail-template-form/models/mail-template-form-values.model';
import {
  toMailTemplateDraft,
  toMailTemplateValues,
} from '@internal/contact-web-feature-admin/lib/utils/mail-template-values/mail-template-values.utils';

/**
 * Component AdminMailTemplatePageComponent
 * @class AdminMailTemplatePageComponent
 *
 * @description
 * Page of a mail (D63): the text of the notification, of the acknowledgement or of a reply template, or a new
 * template at `new`, whose first save gives the page its address without moving it. Beside the form, the mail as its reader gets it follows the typing, and can be sent
 * to the owner before it is saved. Saves with `If-Match`; a shipped text can be brought back, an added template
 * deleted, and unsaved changes are never lost without a question.
 */
@Component({
  selector: 'contact-admin-mail-template-page',
  imports: [
    ButtonDirective,
    FormAlertsComponent,
    MailPreviewComponent,
    MailTemplateFormComponent,
    PAGE_HEADER_IMPORTS,
    RouterLink,
    SkeletonDirective,
    TileDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AdminMailStore, AdminMailPreviewStore],
  host: {
    class: 'flex min-h-dvh flex-col',
    '(window:keydown.control.s)': 'shortcut($event)',
    '(window:keydown.meta.s)': 'shortcut($event)',
    '(window:beforeunload)': 'beforeUnload($event)',
  },
  templateUrl: './admin-mail-template-page.component.html',
})
export class AdminMailTemplatePageComponent {
  // #region Properties
  /**
   * Property id
   * @readonly
   *
   * @description
   * Template identifier from the route, none for a template that is not saved yet.
   *
   * @type {InputSignalWithTransform<string | undefined, string | undefined>}
   */
  public readonly id: InputSignalWithTransform<string | undefined, string | undefined> = input<
    string | undefined,
    string | undefined
  >(undefined, { transform: savedId });

  /**
   * Property store
   * @readonly
   *
   * @description
   * Settings, templates and writes of the page.
   *
   * @type {AdminMailStoreType}
   */
  protected readonly store: AdminMailStoreType = inject<AdminMailStoreType>(AdminMailStore);

  /**
   * Property previews
   * @readonly
   *
   * @description
   * Rendering of the text on screen, and its test.
   *
   * @type {AdminMailPreviewStoreType}
   */
  protected readonly previews: AdminMailPreviewStoreType =
    inject<AdminMailPreviewStoreType>(AdminMailPreviewStore);

  /**
   * Property template
   * @readonly
   *
   * @description
   * Template as last read or written, `null` before a reading, while creating or when it does not exist.
   *
   * @type {WritableSignal<AdminMailTemplate | null>}
   */
  protected readonly template: WritableSignal<AdminMailTemplate | null> =
    signal<AdminMailTemplate | null>(null);

  /**
   * Property creating
   * @readonly
   *
   * @description
   * Whether the page holds a reply template that is not saved yet; its first save ends it, before the address changes.
   *
   * @type {Signal<boolean>}
   */
  protected readonly creating: Signal<boolean> = computed<boolean>(
    (): boolean => !this.id() && !this.template(),
  );

  /**
   * Property kind
   * @readonly
   *
   * @description
   * Kind of the mail; only a reply template can be created.
   *
   * @type {Signal<MailTemplateKind>}
   */
  protected readonly kind: Signal<MailTemplateKind> = computed<MailTemplateKind>(
    (): MailTemplateKind => this.template()?.kind ?? 'reply',
  );

  /**
   * Property name
   * @readonly
   *
   * @description
   * Name of the mail, that of its kind for an automatic one; `null` before a reading.
   *
   * @type {Signal<string | null>}
   */
  protected readonly name: Signal<string | null> = computed<string | null>((): string | null => {
    const template: AdminMailTemplate | null = this.template();
    if (template)
      return template.kind === 'reply' ? template.name : AUTOMATIC_MAIL_NAMES[template.kind];
    if (this.creating()) return $localize`:@@admin.mails.template.create:Nouveau modèle`;
    return this.failure() ? $localize`:@@admin.mails.template.title:Modèle de mail` : null;
  });

  /**
   * Property values
   * @readonly
   *
   * @description
   * Values of the form: those of the template, a start while creating, `null` before a reading.
   *
   * @type {Signal<MailTemplateFormValues | null>}
   */
  protected readonly values: Signal<MailTemplateFormValues | null> =
    computed<MailTemplateFormValues | null>((): MailTemplateFormValues | null => {
      const template: AdminMailTemplate | null = this.template();
      if (template) return toMailTemplateValues(template);
      return this.creating() ? NEW_MAIL_TEMPLATE : null;
    });

  /**
   * Property variables
   * @readonly
   *
   * @description
   * Variables of the mail; a new template takes those of the other replies.
   *
   * @type {Signal<readonly string[]>}
   */
  protected readonly variables: Signal<readonly string[]> = computed<readonly string[]>(
    (): readonly string[] =>
      this.template()?.variables ??
      this.store.templates().find((template): boolean => template.kind === 'reply')?.variables ??
      REPLY_VARIABLES,
  );

  /**
   * Property restorable
   * @readonly
   *
   * @description
   * Whether the text is a shipped one that the owner changed.
   *
   * @type {Signal<boolean>}
   */
  protected readonly restorable: Signal<boolean> = computed<boolean>((): boolean => {
    const template: AdminMailTemplate | null = this.template();
    return template !== null && template.builtIn && template.version > 0;
  });

  /**
   * Property removable
   * @readonly
   *
   * @description
   * Whether the owner created the template.
   *
   * @type {Signal<boolean>}
   */
  protected readonly removable: Signal<boolean> = computed<boolean>(
    (): boolean => this.template()?.builtIn === false,
  );

  /**
   * Property failure
   * @readonly
   *
   * @description
   * Failed reading; a list without the template of the address is one too.
   *
   * @type {Signal<FormFailure | null>}
   */
  protected readonly failure: Signal<FormFailure | null> = computed<FormFailure | null>(
    (): FormFailure | null => {
      if (this.creating()) return null;
      if (this.store.loadCallState().status === 'success' && !this.template())
        return { message: '', status: 404 };
      return this.store.loadCallState().error;
    },
  );

  /**
   * Property loading
   * @readonly
   *
   * @description
   * Whether the page waits for its first reading.
   *
   * @type {Signal<boolean>}
   */
  protected readonly loading: Signal<boolean> = computed<boolean>(
    (): boolean => this.values() === null && this.failure() === null,
  );

  /**
   * Property columns
   * @readonly
   *
   * @description
   * Classes of the form and of the preview beside it.
   *
   * @type {string}
   */
  protected readonly columns: string = MAIL_COLUMNS;

  /**
   * Property form
   * @readonly
   *
   * @description
   * Form of the template, once values exist.
   *
   * @type {Signal<MailTemplateFormComponent | undefined>}
   */
  private readonly form: Signal<MailTemplateFormComponent | undefined> = viewChild<
    MailTemplateFormComponent | undefined
  >(MailTemplateFormComponent);

  /**
   * Property dirty
   * @readonly
   *
   * @description
   * Whether the form holds unsaved changes.
   *
   * @type {Signal<boolean>}
   */
  protected readonly dirty: Signal<boolean> = computed<boolean>(
    (): boolean => this.form()?.dirty() ?? false,
  );

  /**
   * Property text
   * @readonly
   *
   * @description
   * Text on screen; the same words are the same text, whatever else changed in the form.
   *
   * @type {Signal<MailPreviewText | null>}
   */
  protected readonly text: Signal<MailPreviewText | null> = computed<MailPreviewText | null>(
    (): MailPreviewText | null => this.form()?.text() ?? null,
    {
      equal: (before: MailPreviewText | null, after: MailPreviewText | null): boolean =>
        before?.locale === after?.locale &&
        before?.subject === after?.subject &&
        before?.body === after?.body &&
        before?.valid === after?.valid,
    },
  );

  /**
   * Property rendered
   * @readonly
   *
   * @description
   * Last good rendering with its language.
   *
   * @type {WritableSignal<{ readonly locale: ContentLocale; readonly mail: RenderedMail } | null>}
   */
  private readonly rendered: WritableSignal<{
    readonly locale: ContentLocale;
    readonly mail: RenderedMail;
  } | null> = signal<{ readonly locale: ContentLocale; readonly mail: RenderedMail } | null>(null);

  /**
   * Property stale
   * @readonly
   *
   * @description
   * Whether the typing stopped on a text that cannot be rendered.
   *
   * @type {WritableSignal<boolean>}
   */
  protected readonly stale: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property previewFailure
   * @readonly
   *
   * @description
   * Reason of the last failed rendering, kept until a good one: a cut network says it once, not at each word.
   *
   * @type {WritableSignal<string | null>}
   */
  protected readonly previewFailure: WritableSignal<string | null> = signal<string | null>(null);

  /**
   * Property mail
   * @readonly
   *
   * @description
   * Rendering to show. The one of the other language only stays until its replacement comes: it never stands for a
   * text that cannot be rendered.
   *
   * @type {Signal<RenderedMail | null>}
   */
  protected readonly mail: Signal<RenderedMail | null> = computed<RenderedMail | null>(
    (): RenderedMail | null => {
      const rendered: { readonly locale: ContentLocale; readonly mail: RenderedMail } | null =
        this.rendered();
      if (!rendered) return null;
      const awaited: boolean = !this.stale() && !this.previewFailure();
      return rendered.locale === this.text()?.locale || awaited ? rendered.mail : null;
    },
  );

  /**
   * Property asked
   *
   * @description
   * Text of the newest rendering asked for.
   *
   * @type {MailPreviewText | null}
   */
  private asked: MailPreviewText | null = null;

  /**
   * Property leaving
   *
   * @description
   * Set while a creation or a deletion moves to its address, so that it passes the leave guard.
   *
   * @type {boolean}
   */
  private leaving: boolean = false;

  /**
   * Property router
   * @readonly
   *
   * @description
   * Navigates after a creation or a deletion.
   *
   * @type {Router}
   */
  private readonly router: Router = inject<Router>(Router);

  /**
   * Property route
   * @readonly
   *
   * @description
   * Route of the page, base of the relative navigations.
   *
   * @type {ActivatedRoute}
   */
  private readonly route: ActivatedRoute = inject<ActivatedRoute>(ActivatedRoute);

  /**
   * Property document
   * @readonly
   *
   * @description
   * Document searched for an open dialog before the save shortcut.
   *
   * @type {Document}
   */
  private readonly document: Document = inject<Document>(DOCUMENT);

  /**
   * Property confirmations
   * @readonly
   *
   * @description
   * Asks before a deletion, a restoration and before leaving a dirty form.
   *
   * @type {ConfirmDialogService}
   */
  private readonly confirmations: ConfirmDialogService =
    inject<ConfirmDialogService>(ConfirmDialogService);

  /**
   * Property toasts
   * @readonly
   *
   * @description
   * Outcome of each request.
   *
   * @type {ToastService}
   */
  private readonly toasts: ToastService = inject<ToastService>(ToastService);

  /**
   * Property host
   * @readonly
   *
   * @description
   * Host element, searched for the place of the focus once the button of an alert is gone.
   *
   * @type {HTMLElement}
   */
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Injector of the hook that gives the focus back.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Reads the template of the address, renders the text on screen once the typing stops, and names the document.
   */
  public constructor() {
    effect((): void => {
      const id: string | undefined = this.id();
      untracked((): void => {
        if (id !== undefined && id === this.template()?.id) return;
        this.template.set(null);
        this.rendered.set(null);
        this.stale.set(false);
        this.previewFailure.set(null);
        this.store.resetWriteState();
        this.previews.reset();
        void this.read();
      });
    });
    effect((onCleanup: (cleanup: () => void) => void): void => {
      const text: MailPreviewText | null = this.text();
      if (!text) return;
      // The first rendering and the other language have no typing to wait for.
      const typing: boolean = untracked(this.rendered)?.locale === text.locale;
      const timer: ReturnType<typeof setTimeout> = setTimeout(
        (): void => void this.render(text),
        typing ? MAIL_PREVIEW_DELAY_MS : 0,
      );
      onCleanup((): void => clearTimeout(timer));
    });
    this.followTitle();
  }
  // #endregion

  // #region Methods
  /**
   * Method canLeave
   * @method canLeave
   *
   * @description
   * Blocks the navigation during a write and asks before losing changes.
   *
   * @returns {Promise<boolean>} Whether the router may leave.
   */
  public async canLeave(): Promise<boolean> {
    if (this.leaving) return true;
    if (this.store.writing()) return false;
    if (!this.dirty()) return true;
    const accepted: boolean = await this.confirmations.confirm({
      title: $localize`:@@admin.mails.confirm.leave.title:Quitter sans enregistrer\u00a0?`,
      description: $localize`:@@admin.mails.confirm.changesLost:Les modifications de ce mail seront perdues.`,
      confirmLabel: $localize`:@@admin.mails.confirm.leave.confirm:Quitter`,
      cancelLabel: $localize`:@@admin.mails.confirm.keepEditing:Continuer la modification`,
      tone: 'danger',
    });
    return accepted && !this.store.writing();
  }

  /**
   * Method beforeUnload
   * @method beforeUnload
   *
   * @description
   * Asks for the browser's own warning while changes or a write would be lost.
   *
   * @param {BeforeUnloadEvent} event - Document exit event.
   */
  protected beforeUnload(event: BeforeUnloadEvent): void {
    if (this.dirty() || this.store.writing()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  /**
   * Method shortcut
   * @method shortcut
   *
   * @description
   * Saves on Ctrl+S / Cmd+S when there is something to save and no dialog is open.
   *
   * @param {Event} event - Keyboard event.
   */
  protected shortcut(event: Event): void {
    event.preventDefault();
    if (modalOpen(this.document)) return;
    const form: MailTemplateFormComponent | undefined = this.form();
    if (form && (form.dirty() || this.creating())) form.submit();
  }

  /**
   * Method reload
   * @method reload
   *
   * @description
   * Reads again after a failure or a conflict; a successful answer resets the form. The button pressed leaves with
   * its alert: the focus goes to that of the next one, else to the form.
   *
   * @returns {Promise<void>} Completion of the reading.
   */
  protected async reload(): Promise<void> {
    if (this.store.writing()) return;
    if (await this.read()) this.store.resetWriteState();
    restoreFocus(
      this.host,
      'ui-form-alerts button, ui-form-alerts a, contact-mail-template-form form',
      this.injector,
    );
  }

  /**
   * Method save
   * @method save
   *
   * @description
   * Creates the template, then gives the page its address, or saves it with `If-Match`: the answer resets the form,
   * which stays with its focus, and the save bar confirms it.
   *
   * @param {MailTemplateFormValues} values - Valid values of the form.
   *
   * @returns {Promise<void>} Completion of the request.
   */
  protected async save(values: MailTemplateFormValues): Promise<void> {
    if (this.store.writing()) return;
    const template: AdminMailTemplate | null = this.template();
    if (template) {
      const saved: AdminMailTemplate | null = await this.store.save(
        template,
        toMailTemplateDraft(values, template.kind),
      );
      if (saved) this.template.set(saved);
      else this.reportFailure();
      return;
    }
    const created: AdminMailTemplate | null = await this.store.create(
      toMailTemplateDraft(values, 'reply'),
    );
    if (!created) {
      this.reportFailure();
      return;
    }
    this.toasts.success(
      $localize`:@@admin.mails.toast.created:«\u00a0${created.name}:name:\u00a0» créé.`,
    );
    this.template.set(created);
    this.leaving = true;
    await this.router.navigate(['..', created.id], {
      relativeTo: this.route,
      replaceUrl: true,
      scroll: 'manual',
    });
    this.leaving = false;
  }

  /**
   * Method restore
   * @method restore
   *
   * @description
   * Brings the shipped text back once confirmed.
   *
   * @returns {Promise<void>} Completion of the request.
   */
  protected async restore(): Promise<void> {
    const template: AdminMailTemplate | null = this.template();
    if (!template || this.store.writing()) return;
    const confirmed: boolean = await this.confirmations.confirm({
      title: $localize`:@@admin.mails.confirm.restore.title:Rétablir le texte d’origine\u00a0?`,
      description:
        template.kind === 'acknowledgement'
          ? $localize`:@@admin.mails.confirm.restore.acknowledgement:Vos textes français et anglais seront perdus, et l’accusé de réception ne sera plus envoyé.`
          : template.kind === 'notification'
            ? $localize`:@@admin.mails.confirm.restore.notification:Votre texte sera perdu.`
            : $localize`:@@admin.mails.confirm.restore.reply:Le nom et vos textes français et anglais seront perdus.`,
      confirmLabel: $localize`:@@admin.mails.confirm.restore.confirm:Rétablir`,
      cancelLabel: $localize`:@@admin.mails.confirm.cancel:Annuler`,
      tone: 'danger',
    });
    if (!confirmed) return;
    if (!(await this.store.remove(template))) {
      this.reportFailure();
      return;
    }
    // The store has read the list again: the shipped text is known by the service only.
    const error: StoreError | null = this.store.loadCallState().error;
    if (error) {
      this.toasts.error(error.message);
      return;
    }
    this.template.set(this.find());
    this.form()?.focus();
    this.toasts.success($localize`:@@admin.mails.toast.restored:Texte d’origine rétabli.`);
  }

  /**
   * Method remove
   * @method remove
   *
   * @description
   * Deletes an added template once confirmed, then goes back to the list.
   *
   * @returns {Promise<void>} Completion of the request.
   */
  protected async remove(): Promise<void> {
    const template: AdminMailTemplate | null = this.template();
    if (!template || this.store.writing()) return;
    const confirmed: boolean = await this.confirmations.confirm({
      title: $localize`:@@admin.mails.confirm.delete.title:Supprimer «\u00a0${template.name}:name:\u00a0»\u00a0?`,
      description: $localize`:@@admin.mails.confirm.delete.consequence:Les réponses déjà envoyées ne changent pas. Cette action est définitive.`,
      confirmLabel: $localize`:@@admin.mails.action.delete:Supprimer`,
      cancelLabel: $localize`:@@admin.mails.confirm.cancel:Annuler`,
      tone: 'danger',
    });
    if (!confirmed) return;
    if (!(await this.store.remove(template))) {
      this.reportFailure();
      return;
    }
    this.toasts.success(
      $localize`:@@admin.mails.toast.deleted:«\u00a0${template.name}:name:\u00a0» supprimé.`,
    );
    this.leaving = true;
    await this.router.navigate(['../..'], { relativeTo: this.route });
  }

  /**
   * Method retryPreview
   * @method retryPreview
   *
   * @description
   * Renders the text on screen again after a failure.
   */
  protected retryPreview(): void {
    const text: MailPreviewText | null = this.text();
    if (text) void this.render(text);
  }

  /**
   * Method test
   * @method test
   *
   * @description
   * Sends the text on screen to the owner and says how it went.
   *
   * @returns {Promise<void>} Completion of the request.
   */
  protected async test(): Promise<void> {
    const text: MailPreviewText | null = this.text();
    if (!text?.valid) return;
    if (await this.previews.test(this.sample(text))) {
      const address: string = this.store.settings()?.notifyTo ?? '';
      this.toasts.success(
        $localize`:@@admin.mails.toast.tested:Test envoyé à ${address}:address:.`,
        { id: 'mail-test' },
      );
      return;
    }
    const error: StoreError | null = this.previews.testError();
    if (error) this.reportTestFailure(error);
  }

  /**
   * Method read
   * @method read
   *
   * @description
   * Reads the settings and the templates, then shows the one of the address.
   *
   * @returns {Promise<boolean>} Whether the page shows what the service holds.
   */
  private async read(): Promise<boolean> {
    const id: string | undefined = this.id();
    await this.store.load();
    if (id !== this.id() || this.store.loadCallState().status !== 'success') return false;
    // The reading that a new template starts with is for its variables and the address of a test.
    if (id !== undefined) this.template.set(this.find());
    return true;
  }

  /**
   * Method find
   * @method find
   *
   * @description
   * Template of the address in the last reading.
   *
   * @returns {AdminMailTemplate | null} Template, or `null` while creating or when there is none.
   */
  private find(): AdminMailTemplate | null {
    const id: string | undefined = this.id();
    return this.store.templates().find((template): boolean => template.id === id) ?? null;
  }

  /**
   * Method sample
   * @method sample
   *
   * @description
   * Request of a rendering or of a test.
   *
   * @param {MailPreviewText} text - Text on screen.
   *
   * @returns {MailSample} Its request.
   */
  private sample({ locale, subject, body }: MailPreviewText): MailSample {
    return { kind: this.kind(), locale, subject, body };
  }

  /**
   * Method render
   * @method render
   *
   * @description
   * Renders a text that can be, and keeps the last good rendering otherwise.
   *
   * @param {MailPreviewText} text - Text on screen once the typing stopped.
   *
   * @returns {Promise<void>} Completion of the rendering.
   */
  private async render(text: MailPreviewText): Promise<void> {
    this.stale.set(!text.valid);
    if (!text.valid) return;
    this.asked = text;
    await this.previews.render(this.sample(text));
    // A newer text was asked for meanwhile: its own rendering decides.
    if (this.asked !== text) return;
    const error: StoreError | null = this.previews.previewError();
    const mail: RenderedMail | null = this.previews.preview();
    this.previewFailure.set(error?.message ?? null);
    if (mail && !error) this.rendered.set({ locale: text.locale, mail });
  }

  /**
   * Method reportFailure
   * @method reportFailure
   *
   * @description
   * Toasts a failed write; a conflict is left to the alert of the page.
   */
  private reportFailure(): void {
    const error: StoreError | null = this.store.writeError();
    if (!error || this.store.conflict()) return;
    this.toasts.error(
      error.status === 404
        ? $localize`:@@admin.mails.toast.gone:Ce modèle n’existe plus.`
        : error.message,
    );
  }

  /**
   * Method reportTestFailure
   * @method reportTestFailure
   *
   * @description
   * Says why a test did not leave: too many in an hour, or the way out itself, which is set on the server.
   *
   * @param {StoreError} error - Refusal of the service.
   */
  private reportTestFailure(error: StoreError): void {
    if (error.status === 429) {
      this.toasts.error(
        $localize`:@@admin.mails.toast.test.limit:Déjà cinq tests en une heure. Réessayez plus tard.`,
        { id: 'mail-test' },
      );
      return;
    }
    if (error.status === 502) {
      this.toasts.error($localize`:@@admin.mails.toast.test.refused:Le test n’a pas abouti.`, {
        id: 'mail-test',
        description:
          TEST_FAILURES[error.details?.[0] ?? ''] ??
          $localize`:@@admin.mails.toast.test.refused.hint:Le service d’envoi l’a refusé ou ne répond pas. Vérifiez ses réglages sur le serveur.`,
      });
      return;
    }
    this.toasts.error(error.message, { id: 'mail-test' });
  }

  /**
   * Method followTitle
   * @method followTitle
   *
   * @description
   * Names the document after the mail once it is read, or after the new template.
   */
  private followTitle(): void {
    const title: Title = inject<Title>(Title);
    effect((): void => {
      // The router puts the title of the route at each address.
      this.id();
      const name: string | null = this.name();
      if (name && (this.template() || this.creating()))
        title.setTitle(
          $localize`:@@admin.mails.template.documentTitle:${name}:name: — Mails — Administration`,
        );
    });
  }
  // #endregion
}

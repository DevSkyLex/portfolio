import {
  type EffectRef,
  type Signal,
  type WritableSignal,
  DestroyRef,
  Injectable,
  Injector,
  LOCALE_ID,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import {
  AdminInboxStore,
  AdminMailStore,
  AdminRepliesStore,
  type AdminInboxStoreType,
  type AdminMailStoreType,
  type AdminMessage,
  type AdminRepliesStoreType,
  type AdminReply,
  type ReplyDraft,
  type ReplyVariables,
  type StoreError,
} from '@vfortin/contact-web-data-access';
import { ConfirmDialogService, ToastService } from '@vfortin/ui';
import { REPLIES_READ_DELAY_MS } from '@internal/contact-web-feature-admin/lib/constants/inbox-read.constants';
import type { KeptReply } from '@internal/contact-web-feature-admin/lib/services/inbox-conversation/models/kept-reply.interface';
import type { ReplyFormValues } from '@internal/contact-web-feature-admin/lib/ui/forms/reply-form/models/reply-form-values.model';
import { replySubject } from '@internal/contact-web-feature-admin/lib/utils/reply-subject/reply-subject.utils';

/**
 * Service InboxConversationService
 * @class InboxConversationService
 *
 * @description
 * Conversation with the visitor of the message on screen, provided by the inbox page with its stores: the replies
 * already written, the one being written and its sending. A text belongs to its message: it stays when another
 * message is opened, when a sending is refused and when the list changes, until it is sent, abandoned or lost with
 * the page, which asks first.
 */
@Injectable()
export class InboxConversationService {
  // #region Properties
  /**
   * Property inbox
   * @readonly
   *
   * @description
   * Messages of the page: a reply changes the state and the version of its message.
   *
   * @type {AdminInboxStoreType}
   */
  private readonly inbox: AdminInboxStoreType = inject<AdminInboxStoreType>(AdminInboxStore);

  /**
   * Property store
   * @readonly
   *
   * @description
   * Replies of one message and their sending. It forgets everything when another message is opened, so what
   * belongs to a message that is no longer on screen is held here.
   *
   * @type {AdminRepliesStoreType}
   */
  private readonly store: AdminRepliesStoreType = inject<AdminRepliesStoreType>(AdminRepliesStore);

  /**
   * Property mail
   * @readonly
   *
   * @description
   * Templates and addresses, read with the first message so that a reply opens complete.
   *
   * @type {AdminMailStoreType}
   */
  private readonly mail: AdminMailStoreType = inject<AdminMailStoreType>(AdminMailStore);

  /**
   * Property confirmations
   * @readonly
   *
   * @description
   * Asks before a text is lost or a reply sent twice.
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
   * Reports what no longer has a place on screen.
   *
   * @type {ToastService}
   */
  private readonly toasts: ToastService = inject<ToastService>(ToastService);

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Injector of the effect that waits for another write.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);

  /**
   * Property names
   * @readonly
   *
   * @description
   * Joins the names of several visitors in the build locale.
   *
   * @type {Intl.ListFormat}
   */
  private readonly names: Intl.ListFormat = new Intl.ListFormat(inject<string>(LOCALE_ID));

  /**
   * Property shownId
   * @readonly
   *
   * @description
   * Message on screen, `null` for none.
   *
   * @type {WritableSignal<string | null>}
   */
  private readonly shownId: WritableSignal<string | null> = signal<string | null>(null);

  /**
   * Property openId
   * @readonly
   *
   * @description
   * Message whose reply is open for writing, `null` for none.
   *
   * @type {WritableSignal<string | null>}
   */
  private readonly openId: WritableSignal<string | null> = signal<string | null>(null);

  /**
   * Property kept
   * @readonly
   *
   * @description
   * Replies started, by message; one that was only opened stays there without being a draft.
   *
   * @type {WritableSignal<ReadonlyMap<string, KeptReply>>}
   */
  private readonly kept: WritableSignal<ReadonlyMap<string, KeptReply>> = signal<
    ReadonlyMap<string, KeptReply>
  >(new Map<string, KeptReply>());

  /**
   * Property outgoing
   * @readonly
   *
   * @description
   * Sendings that wait for the answer of the service, by message.
   *
   * @type {WritableSignal<ReadonlyMap<string, Promise<void>>>}
   */
  private readonly outgoing: WritableSignal<ReadonlyMap<string, Promise<void>>> = signal<
    ReadonlyMap<string, Promise<void>>
  >(new Map<string, Promise<void>>());

  /**
   * Property retrying
   * @readonly
   *
   * @description
   * Failed reply being queued again.
   *
   * @type {WritableSignal<string | null>}
   */
  private readonly retrying: WritableSignal<string | null> = signal<string | null>(null);

  /**
   * Property timer
   *
   * @description
   * Reading of the replies that waits for the message to stay on screen.
   *
   * @type {ReturnType<typeof setTimeout> | undefined}
   */
  private timer: ReturnType<typeof setTimeout> | undefined;

  /**
   * Property current
   * @readonly
   *
   * @description
   * Whether the store holds the replies of the message on screen, not those of the one before.
   *
   * @type {Signal<boolean>}
   */
  private readonly current: Signal<boolean> = computed<boolean>(
    (): boolean => this.shownId() !== null && this.store.messageId() === this.shownId(),
  );

  /**
   * Property replies
   * @readonly
   *
   * @description
   * Replies of the message on screen, oldest first.
   *
   * @type {Signal<readonly AdminReply[]>}
   */
  public readonly replies: Signal<readonly AdminReply[]> = computed<readonly AdminReply[]>(
    (): readonly AdminReply[] => (this.current() ? this.store.replies() : []),
  );

  /**
   * Property variables
   * @readonly
   *
   * @description
   * Values that fill a template for the message on screen, `null` until they are read.
   *
   * @type {Signal<ReplyVariables | null>}
   */
  public readonly variables: Signal<ReplyVariables | null> = computed<ReplyVariables | null>(
    (): ReplyVariables | null => (this.current() ? this.store.variables() : null),
  );

  /**
   * Property loading
   * @readonly
   *
   * @description
   * Whether the replies of the message on screen are still to come.
   *
   * @type {Signal<boolean>}
   */
  public readonly loading: Signal<boolean> = computed<boolean>(
    (): boolean => this.shownId() !== null && (!this.current() || this.store.loading()),
  );

  /**
   * Property failed
   * @readonly
   *
   * @description
   * Whether the replies of the message on screen could not be read.
   *
   * @type {Signal<boolean>}
   */
  public readonly failed: Signal<boolean> = computed<boolean>(
    (): boolean => this.current() && this.store.loadCallState().error !== null,
  );

  /**
   * Property writing
   * @readonly
   *
   * @description
   * Text of the reply open under the message on screen, `null` while none is.
   *
   * @type {Signal<ReplyFormValues | null>}
   */
  public readonly writing: Signal<ReplyFormValues | null> = computed<ReplyFormValues | null>(
    (): ReplyFormValues | null => {
      const id: string | null = this.openId();
      return id !== null && id === this.shownId() ? (this.kept().get(id)?.values ?? null) : null;
    },
  );

  /**
   * Property sending
   * @readonly
   *
   * @description
   * Whether the reply to the message on screen is on its way to the service.
   *
   * @type {Signal<boolean>}
   */
  public readonly sending: Signal<boolean> = computed<boolean>((): boolean =>
    this.outgoing().has(this.shownId() ?? ''),
  );

  /**
   * Property refusal
   * @readonly
   *
   * @description
   * Why the reply to the message on screen was refused, `null` when it was not.
   *
   * @type {Signal<StoreError | null>}
   */
  public readonly refusal: Signal<StoreError | null> = computed<StoreError | null>(
    (): StoreError | null => (this.current() ? this.store.sendError() : null),
  );

  /**
   * Property retryingId
   * @readonly
   *
   * @description
   * Failed reply being queued again, `null` for none.
   *
   * @type {Signal<string | null>}
   */
  public readonly retryingId: Signal<string | null> = this.retrying.asReadonly();

  /**
   * Property drafts
   * @readonly
   *
   * @description
   * Messages with a reply that holds something typed: the list marks them, and leaving the page asks.
   *
   * @type {Signal<ReadonlySet<string>>}
   */
  public readonly drafts: Signal<ReadonlySet<string>> = computed<ReadonlySet<string>>(
    (): ReadonlySet<string> =>
      new Set<string>(
        [...this.kept()]
          .filter(([, reply]: [string, KeptReply]): boolean => this.typed(reply))
          .map(([id]: [string, KeptReply]): string => id),
      ),
  );

  /**
   * Property unsaved
   * @readonly
   *
   * @description
   * Whether closing the page now would lose a text.
   *
   * @type {Signal<boolean>}
   */
  public readonly unsaved: Signal<boolean> = computed<boolean>(
    (): boolean => this.drafts().size > 0 || this.outgoing().size > 0,
  );
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Gives its subject to a reply that was started before the message was known in full, and reads nothing more
   * once the page is left.
   */
  public constructor() {
    inject<DestroyRef>(DestroyRef).onDestroy((): void => clearTimeout(this.timer));
    effect((): void => {
      const id: string | null = this.shownId();
      const variables: ReplyVariables | null = this.variables();
      if (id === null || !variables) return;
      untracked((): void => {
        const reply: KeptReply | undefined = this.kept().get(id);
        if (reply?.start !== '' || reply.values.subject.trim() !== '') return;
        const subject: string = replySubject(variables.subject);
        this.keep(id, { ...reply, start: subject, values: { ...reply.values, subject } });
      });
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method show
   * @method show
   *
   * @description
   * Follows the message on screen: its replies, and what a new one needs, are read once it has stayed there a
   * moment, and the reply being written to another one closes, its text kept.
   *
   * @param {string | null} id - Message on screen, `null` for none.
   */
  public show(id: string | null): void {
    clearTimeout(this.timer);
    this.shownId.set(id);
    if (this.openId() !== id) this.openId.set(null);
    if (id === null) {
      void this.store.open(null);
    } else {
      this.timer = setTimeout((): void => {
        void this.store.open(id);
        this.prepare();
      }, REPLIES_READ_DELAY_MS);
    }
  }

  /**
   * Method reload
   * @method reload
   *
   * @description
   * Reads again what a reply needs and is missing: the replies with the values of the message, and the templates.
   */
  public reload(): void {
    if (this.failed()) void this.store.reload();
    if (this.openId() !== null) this.prepare();
  }

  /**
   * Method compose
   * @method compose
   *
   * @description
   * Opens a reply under the message on screen: the draft kept for it, else an empty one.
   *
   * @param {AdminMessage} message - Message on screen.
   */
  public compose(message: AdminMessage): void {
    if (!this.drafts().has(message.id)) {
      const variables: ReplyVariables | null = this.variables();
      const start: string = variables ? replySubject(variables.subject) : '';
      this.keep(message.id, {
        to: message.name,
        start,
        values: { template: null, subject: start, body: '' },
      });
    }
    this.openId.set(message.id);
    this.prepare();
  }

  /**
   * Method edit
   * @method edit
   *
   * @description
   * Keeps the text of the open reply at each change.
   *
   * @param {ReplyFormValues} values - Text as it stands.
   */
  public edit(values: ReplyFormValues): void {
    const id: string | null = this.openId();
    const reply: KeptReply | undefined = id === null ? undefined : this.kept().get(id);
    if (id !== null && reply) this.keep(id, { ...reply, values });
  }

  /**
   * Method cancel
   * @method cancel
   *
   * @description
   * Closes the open reply, after confirmation when something was typed.
   *
   * @param {AdminMessage} message - Message on screen.
   *
   * @returns {Promise<void>} Resolves once the reply is closed or kept.
   */
  public async cancel(message: AdminMessage): Promise<void> {
    if (this.drafts().has(message.id)) {
      const confirmed: boolean = await this.confirmations.confirm({
        title: $localize`:@@admin.inbox.reply.discard.title:Abandonner cette réponse\u00a0?`,
        description: $localize`:@@admin.inbox.reply.discard.description:Le texte écrit pour ${message.name}:name: sera perdu.`,
        confirmLabel: $localize`:@@admin.inbox.reply.discard.confirm:Abandonner`,
        cancelLabel: $localize`:@@admin.inbox.reply.keepWriting:Continuer la réponse`,
        tone: 'danger',
      });
      if (!confirmed) return;
    }
    this.forget(message.id);
  }

  /**
   * Method forget
   * @method forget
   *
   * @description
   * Drops the reply started for a message that is sent, abandoned or gone.
   *
   * @param {string} id - Message.
   */
  public forget(id: string): void {
    if (this.openId() === id) this.openId.set(null);
    this.kept.update((replies: ReadonlyMap<string, KeptReply>): ReadonlyMap<string, KeptReply> => {
      const others: Map<string, KeptReply> = new Map<string, KeptReply>(replies);
      others.delete(id);
      return others;
    });
    if (this.store.messageId() === id) this.store.resetSendState();
  }

  /**
   * Method send
   * @method send
   *
   * @description
   * Sends the open reply. Accepted, it joins the conversation and its message is marked answered; refused, the
   * text stays. A second call for the same message does nothing, even after another one was read meanwhile.
   *
   * @param {AdminMessage} message - Message on screen.
   *
   * @returns {Promise<void>} Resolves once the outcome is applied.
   */
  public async send(message: AdminMessage): Promise<void> {
    const reply: KeptReply | undefined = this.kept().get(message.id);
    if (!reply || this.outgoing().has(message.id)) return;
    const sending: Promise<void> = this.deliver(message, {
      subject: reply.values.subject.trim(),
      body: reply.values.body.trim(),
    });
    this.outgoing.update(
      (others: ReadonlyMap<string, Promise<void>>): ReadonlyMap<string, Promise<void>> =>
        new Map<string, Promise<void>>(others).set(message.id, sending),
    );
    try {
      await sending;
    } finally {
      this.outgoing.update(
        (others: ReadonlyMap<string, Promise<void>>): ReadonlyMap<string, Promise<void>> =>
          new Map<string, Promise<void>>(
            [...others].filter(([id]: [string, Promise<void>]): boolean => id !== message.id),
          ),
      );
    }
  }

  /**
   * Method retry
   * @method retry
   *
   * @description
   * Sends a failed reply again. One that may have arrived is only sent after a confirmation.
   *
   * @param {AdminMessage} message - Message on screen.
   * @param {AdminReply} reply - Failed reply.
   *
   * @returns {Promise<void>} Resolves once the outcome is applied.
   */
  public async retry(message: AdminMessage, reply: AdminReply): Promise<void> {
    if (this.retrying() !== null) return;
    if (reply.failure === 'uncertain') {
      const confirmed: boolean = await this.confirmations.confirm({
        title: $localize`:@@admin.inbox.replies.again.title:Envoyer cette réponse à nouveau\u00a0?`,
        description: $localize`:@@admin.inbox.replies.again.description:L’envoi a été interrompu sans que l’on sache s’il a abouti. ${message.name}:name: pourrait recevoir cette réponse deux fois.`,
        confirmLabel: $localize`:@@admin.inbox.replies.again.confirm:Envoyer à nouveau`,
      });
      if (!confirmed) return;
    }
    this.retrying.set(reply.id);
    await this.store.retry(reply);
    this.retrying.set(null);
    const error: StoreError | null = this.store.retryCallState().error;
    if (!error) return;
    // Sent or queued by another tab meanwhile, or erased with its message: the actual state says it.
    if (error.status === 404 || error.status === 409) {
      await this.store.reload();
      return;
    }
    this.toasts.error(
      $localize`:@@admin.inbox.toast.retryFailed:La réponse n’a pas été envoyée à nouveau.`,
      { description: error.message },
    );
  }

  /**
   * Method canLeave
   * @method canLeave
   *
   * @description
   * Whether the page may be left. A reply on its way is waited for, since its text comes back if it is refused.
   *
   * @returns {Promise<boolean>} `true` without a draft, else the answer of the administrator.
   */
  public async canLeave(): Promise<boolean> {
    await Promise.all(this.outgoing().values());
    const to: readonly string[] = [...this.drafts()].map(
      (id: string): string => this.kept().get(id)?.to ?? '',
    );
    if (to.length === 0) return true;
    return this.confirmations.confirm({
      title: $localize`:@@admin.inbox.leave.title:Quitter sans envoyer\u00a0?`,
      description:
        to.length === 1
          ? $localize`:@@admin.inbox.leave.one:Votre réponse à ${to[0]}:name: n’est pas envoyée. Elle sera perdue.`
          : $localize`:@@admin.inbox.leave.other:Vos réponses à ${this.names.format(to)}:names: ne sont pas envoyées. Elles seront perdues.`,
      confirmLabel: $localize`:@@admin.inbox.leave.confirm:Quitter`,
      cancelLabel: $localize`:@@admin.inbox.reply.keepWriting:Continuer la réponse`,
      tone: 'danger',
    });
  }

  /**
   * Method prepare
   * @method prepare
   *
   * @description
   * Reads the templates and the addresses, once.
   */
  private prepare(): void {
    if (this.mail.settings() === null && !this.mail.loading()) void this.mail.load();
  }

  /**
   * Method keep
   * @method keep
   *
   * @description
   * Replaces the reply kept for a message.
   *
   * @param {string} id - Message.
   * @param {KeptReply} reply - Reply as it stands.
   */
  private keep(id: string, reply: KeptReply): void {
    this.kept.update((replies: ReadonlyMap<string, KeptReply>): ReadonlyMap<string, KeptReply> =>
      new Map<string, KeptReply>(replies).set(id, reply),
    );
  }

  /**
   * Method typed
   * @method typed
   *
   * @description
   * Whether a reply holds something to lose: a text, or a subject of the administrator.
   *
   * @param {KeptReply} reply - Reply started.
   *
   * @returns {boolean} `true` for a draft.
   */
  private typed({ start, values }: KeptReply): boolean {
    const subject: string = values.subject.trim();
    return values.body.trim() !== '' || (subject !== '' && subject !== start.trim());
  }

  /**
   * Method deliver
   * @method deliver
   *
   * @description
   * Hands a reply to the service and applies the answer, wherever the administrator is by then.
   *
   * @param {AdminMessage} message - Message answered.
   * @param {ReplyDraft} draft - Text to send.
   *
   * @returns {Promise<void>} Resolves once the outcome is applied.
   */
  private async deliver(message: AdminMessage, draft: ReplyDraft): Promise<void> {
    // The automatic reading of the message, or its archiving, changes the version that the reply answers.
    await this.settled();
    const known: ReadonlySet<string> = new Set<string>(
      this.replies().map((reply: AdminReply): string => reply.id),
    );
    const answered: AdminMessage | null = await this.store.send(
      this.inbox.messages().find((row: AdminMessage): boolean => row.id === message.id) ?? message,
      draft,
    );
    if (answered) {
      this.inbox.replace(answered);
      this.accepted(message.id);
      return;
    }
    const refused: boolean = this.store.messageId() === message.id;
    if (refused && this.store.conflict() && (await this.reconcile(message, draft, known))) return;
    // The open form says why. Without it, nothing on screen does.
    if (this.openId() === message.id) return;
    this.toasts.error(
      $localize`:@@admin.inbox.toast.replyFailed:La réponse à ${message.name}:name: n’est pas partie.`,
      {
        description: $localize`:@@admin.inbox.toast.replyKept:Votre texte est gardé avec son message.`,
      },
    );
  }

  /**
   * Method reconcile
   * @method reconcile
   *
   * @description
   * Reads the message again after a conflict. The change may be this very reply, accepted by a first sending whose
   * answer was lost: it is then in the conversation, and sending it again would repeat it.
   *
   * @param {AdminMessage} message - Message answered.
   * @param {ReplyDraft} draft - Text refused.
   * @param {ReadonlySet<string>} known - Replies read before the sending.
   *
   * @returns {Promise<boolean>} Whether there is nothing left to say: the reply had left, or the message has moved.
   */
  private async reconcile(
    message: AdminMessage,
    draft: ReplyDraft,
    known: ReadonlySet<string>,
  ): Promise<boolean> {
    await Promise.all([this.inbox.load(), this.store.reload()]);
    const arrived: boolean =
      this.store.messageId() === message.id &&
      this.store
        .replies()
        .some(
          (reply: AdminReply): boolean =>
            !known.has(reply.id) && reply.subject === draft.subject && reply.body === draft.body,
        );
    if (arrived) {
      this.accepted(message.id);
      return true;
    }
    if (this.inbox.messages().some((row: AdminMessage): boolean => row.id === message.id)) {
      return false;
    }
    this.toasts.warning(
      $localize`:@@admin.inbox.toast.replyMoved:Le message de ${message.name}:name: a changé et n’est plus dans cette liste.`,
      {
        description: $localize`:@@admin.inbox.toast.replyKept:Votre texte est gardé avec son message.`,
      },
    );
    return true;
  }

  /**
   * Method accepted
   * @method accepted
   *
   * @description
   * Closes a reply that the service has taken. A reading that the sending overtook never ends: it starts again.
   *
   * @param {string} id - Message answered.
   */
  private accepted(id: string): void {
    this.forget(id);
    if (this.store.messageId() === id && this.store.loading()) void this.store.reload();
    this.toasts.success($localize`:@@admin.inbox.toast.replySent:Réponse envoyée.`);
  }

  /**
   * Method settled
   * @method settled
   *
   * @description
   * Waits for the running write of the inbox and for the reading that follows it, which brings the new version.
   *
   * @returns {Promise<void>} Resolves once the list is up to date.
   */
  private settled(): Promise<void> {
    const busy: () => boolean = (): boolean => this.inbox.writing() || this.inbox.loading();
    if (!busy()) return Promise.resolve();
    return new Promise<void>((resolve: () => void): void => {
      const watch: EffectRef = effect(
        (): void => {
          if (busy()) return;
          watch.destroy();
          resolve();
        },
        { injector: this.injector },
      );
    });
  }
  // #endregion
}

import { computed, inject } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withHooks,
  withMethods,
  withState,
} from '@ngrx/signals';
import {
  type StoreError,
  errorCallState,
  idleCallState,
  pendingCallState,
  successCallState,
  toStoreError,
} from '@vfortin/web-http';
import { firstValueFrom } from 'rxjs';
import { REPLY_REFRESH_MS } from '@internal/contact-web-data-access/lib/constants/admin-mail.constants';
import type { AdminMessage } from '@internal/contact-web-data-access/lib/models/admin-message/admin-message.type';
import type { AcceptedReply } from '@internal/contact-web-data-access/lib/models/admin-reply/accepted-reply.interface';
import type { AdminReply } from '@internal/contact-web-data-access/lib/models/admin-reply/admin-reply.interface';
import type { AdminReplyList } from '@internal/contact-web-data-access/lib/models/admin-reply/admin-reply-list.interface';
import type { ReplyDraft } from '@internal/contact-web-data-access/lib/models/admin-reply/reply-draft.interface';
import { AdminRepliesApiService } from '@internal/contact-web-data-access/lib/services/admin-replies/admin-replies.service';
import type { AdminRepliesState } from '@internal/contact-web-data-access/lib/state/admin-replies/models/admin-replies-state.interface';

/**
 * Constant INITIAL_STATE
 *
 * @description
 * No open message, every call idle.
 *
 * @type {AdminRepliesState}
 */
const INITIAL_STATE: AdminRepliesState = {
  messageId: null,
  replies: [],
  variables: null,
  loadCallState: idleCallState(),
  sendCallState: idleCallState(),
  retryCallState: idleCallState(),
};

/**
 * Constant AdminRepliesStore
 *
 * @description
 * Replies of the message open in the inbox. While one is queued, the list is read again every few seconds, so the
 * delivery state follows the worker; an answer about a message that is no longer open is dropped.
 */
export const AdminRepliesStore = signalStore(
  withState<AdminRepliesState>(INITIAL_STATE),
  withComputed((store) => ({
    loading: computed<boolean>((): boolean => store.loadCallState().status === 'pending'),
    sending: computed<boolean>((): boolean => store.sendCallState().status === 'pending'),
    retrying: computed<boolean>((): boolean => store.retryCallState().status === 'pending'),
    sendError: computed<StoreError | null>((): StoreError | null => store.sendCallState().error),
    // A 412 means that the message changed since it was opened: read it again before sending.
    conflict: computed<boolean>((): boolean => store.sendCallState().error?.status === 412),
  })),
  withMethods(
    (
      store,
      api: AdminRepliesApiService = inject<AdminRepliesApiService>(AdminRepliesApiService),
    ) => {
      /**
       * Variable generation
       *
       * @description
       * Version of the shown list: an older reading never overwrites a newer reading or a write.
       *
       * @type {number}
       */
      let generation: number = 0;
      /**
       * Variable timer
       *
       * @description
       * Pending background reading.
       *
       * @type {ReturnType<typeof setTimeout> | undefined}
       */
      let timer: ReturnType<typeof setTimeout> | undefined;

      /**
       * Function schedule
       *
       * @description
       * Plans the next background reading while a reply is queued, and cancels it otherwise.
       *
       * @returns {void} Replaces the pending timer.
       */
      const schedule = (): void => {
        clearTimeout(timer);
        const id: string | null = store.messageId();
        if (id === null || !store.replies().some((reply): boolean => reply.status === 'queued')) {
          return;
        }
        timer = setTimeout((): void => void read(id, true), REPLY_REFRESH_MS);
      };

      /**
       * Function read
       *
       * @description
       * Reads the list. A failed background reading keeps the shown replies and tries again later.
       *
       * @param {string} id - Open message.
       * @param {boolean} background - Whether the reading leaves the load state alone.
       *
       * @returns {Promise<void>} Completion of the reading.
       */
      const read = async (id: string, background: boolean): Promise<void> => {
        const ticket: number = ++generation;
        clearTimeout(timer);
        if (!background) patchState(store, { loadCallState: pendingCallState() });
        try {
          const list: AdminReplyList = await firstValueFrom(api.list(id));
          if (ticket !== generation) return;
          patchState(store, { ...list, loadCallState: successCallState() });
        } catch (error: unknown) {
          if (ticket !== generation) return;
          if (!background)
            patchState(store, { loadCallState: errorCallState(toStoreError(error)) });
        }
        schedule();
      };

      return {
        /**
         * Shows the replies of a message, or none.
         *
         * @param {string | null} messageId - Message to open.
         *
         * @returns {Promise<void>} Completion of the reading.
         */
        async open(messageId: string | null): Promise<void> {
          generation++;
          clearTimeout(timer);
          patchState(store, { ...INITIAL_STATE, messageId });
          if (messageId !== null) await read(messageId, false);
        },
        /**
         * Reads the open message again.
         *
         * @returns {Promise<void>} Completion of the reading.
         */
        async reload(): Promise<void> {
          const id: string | null = store.messageId();
          if (id !== null) await read(id, false);
        },
        /**
         * Queues a reply. A second call while one is pending does nothing, so a double click sends one mail.
         * A reply to a message that is no longer open leaves the state of the open one alone.
         *
         * @param {AdminMessage} message - Open message, with the version sent in `If-Match`.
         * @param {ReplyDraft} draft - Text of the reply.
         *
         * @returns {Promise<AdminMessage | null>} Answered message to hand to the inbox, or `null` on a failure.
         */
        async send(message: AdminMessage, draft: ReplyDraft): Promise<AdminMessage | null> {
          if (store.messageId() === message.id) {
            if (store.sending()) return null;
            patchState(store, { sendCallState: pendingCallState() });
          }
          try {
            const accepted: AcceptedReply = await firstValueFrom(api.send(message, draft));
            if (store.messageId() === message.id) {
              generation++;
              patchState(store, {
                // A background reading can bring the new reply before this answer.
                replies: [
                  ...store.replies().filter((item): boolean => item.id !== accepted.reply.id),
                  accepted.reply,
                ],
                sendCallState: successCallState(),
              });
              schedule();
            }
            return accepted.message;
          } catch (error: unknown) {
            if (store.messageId() === message.id) {
              patchState(store, { sendCallState: errorCallState(toStoreError(error)) });
            }
            return null;
          }
        },
        /**
         * Queues a failed reply again.
         *
         * @param {AdminReply} reply - Failed reply of the open message.
         *
         * @returns {Promise<void>} Completion of the request.
         */
        async retry(reply: AdminReply): Promise<void> {
          const id: string | null = store.messageId();
          if (id === null || store.retrying()) return;
          patchState(store, { retryCallState: pendingCallState() });
          try {
            const queued: AdminReply = await firstValueFrom(api.retry(id, reply.id));
            if (store.messageId() !== id) return;
            generation++;
            patchState(store, {
              replies: store
                .replies()
                .map((item): AdminReply => (item.id === queued.id ? queued : item)),
              retryCallState: successCallState(),
            });
            schedule();
          } catch (error: unknown) {
            if (store.messageId() !== id) return;
            patchState(store, { retryCallState: errorCallState(toStoreError(error)) });
          }
        },
        /**
         * Clears the outcome of the latest reply, for a new draft.
         *
         * @returns {void} Resets the call state.
         */
        resetSendState(): void {
          if (!store.sending()) patchState(store, { sendCallState: idleCallState() });
        },
        /**
         * Stops the background readings.
         *
         * @returns {void} Cancels the timer and drops a pending answer.
         */
        stop(): void {
          generation++;
          clearTimeout(timer);
        },
      };
    },
  ),
  withHooks({
    onDestroy(store: { readonly stop: () => void }): void {
      store.stop();
    },
  }),
);

/**
 * Type AdminRepliesStoreType
 * @type AdminRepliesStoreType
 *
 * @description
 * Instance type of the replies SignalStore.
 *
 * @type {InstanceType<typeof AdminRepliesStore>}
 */
export type AdminRepliesStoreType = InstanceType<typeof AdminRepliesStore>;

import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import {
  type StoreError,
  errorCallState,
  idleCallState,
  pendingCallState,
  successCallState,
  toStoreError,
} from '@vfortin/web-http';
import { firstValueFrom } from 'rxjs';
import type { MailSample } from '@internal/contact-web-data-access/lib/models/admin-mail/mail-sample.interface';
import type { RenderedMail } from '@internal/contact-web-data-access/lib/models/admin-mail/rendered-mail.interface';
import { AdminMailApiService } from '@internal/contact-web-data-access/lib/services/admin-mail/admin-mail.service';
import type { AdminMailPreviewState } from '@internal/contact-web-data-access/lib/state/admin-mail-preview/models/admin-mail-preview-state.interface';

/**
 * Constant INITIAL_STATE
 *
 * @description
 * No rendering, both call states idle.
 *
 * @type {AdminMailPreviewState}
 */
const INITIAL_STATE: AdminMailPreviewState = {
  preview: null,
  previewCallState: idleCallState(),
  testCallState: idleCallState(),
};

/**
 * Constant AdminMailPreviewStore
 *
 * @description
 * Rendering of the text being edited, and its test send to the owner. Only the newest rendering is shown; the
 * editor decides when to ask for one.
 */
export const AdminMailPreviewStore = signalStore(
  withState<AdminMailPreviewState>(INITIAL_STATE),
  withComputed((store) => ({
    rendering: computed<boolean>((): boolean => store.previewCallState().status === 'pending'),
    testing: computed<boolean>((): boolean => store.testCallState().status === 'pending'),
    previewError: computed<StoreError | null>(
      (): StoreError | null => store.previewCallState().error,
    ),
    testError: computed<StoreError | null>((): StoreError | null => store.testCallState().error),
  })),
  withMethods(
    (store, api: AdminMailApiService = inject<AdminMailApiService>(AdminMailApiService)) => {
      let generation: number = 0;

      return {
        /**
         * Renders a text; a refused one keeps the last rendering and records its error.
         *
         * @param {MailSample} sample - Text being edited.
         *
         * @returns {Promise<void>} Completion of the rendering.
         */
        async render(sample: MailSample): Promise<void> {
          const ticket: number = ++generation;
          patchState(store, { previewCallState: pendingCallState() });
          try {
            const preview: RenderedMail = await firstValueFrom(api.preview(sample));
            if (ticket !== generation) return;
            patchState(store, { preview, previewCallState: successCallState() });
          } catch (error: unknown) {
            if (ticket !== generation) return;
            patchState(store, { previewCallState: errorCallState(toStoreError(error)) });
          }
        },
        /**
         * Sends a text to the mailbox of the owner, once at a time.
         *
         * @param {MailSample} sample - Text being edited.
         *
         * @returns {Promise<boolean>} Whether the transport accepted the mail.
         */
        async test(sample: MailSample): Promise<boolean> {
          if (store.testing()) return false;
          patchState(store, { testCallState: pendingCallState() });
          try {
            await firstValueFrom(api.test(sample));
            patchState(store, { testCallState: successCallState() });
            return true;
          } catch (error: unknown) {
            patchState(store, { testCallState: errorCallState(toStoreError(error)) });
            return false;
          }
        },
        /**
         * Forgets the rendering and the outcomes, for another text.
         *
         * @returns {void} Restores the initial state.
         */
        reset(): void {
          generation++;
          patchState(store, INITIAL_STATE);
        },
      };
    },
  ),
);

/**
 * Type AdminMailPreviewStoreType
 * @type AdminMailPreviewStoreType
 *
 * @description
 * Instance type of the preview SignalStore.
 *
 * @type {InstanceType<typeof AdminMailPreviewStore>}
 */
export type AdminMailPreviewStoreType = InstanceType<typeof AdminMailPreviewStore>;

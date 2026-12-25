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
import { type Observable, firstValueFrom, forkJoin } from 'rxjs';
import type { AdminMailSettings } from '@internal/contact-web-data-access/lib/models/admin-mail/admin-mail-settings.interface';
import type { AdminMailTemplate } from '@internal/contact-web-data-access/lib/models/admin-mail/admin-mail-template.interface';
import type { MailTemplateDraft } from '@internal/contact-web-data-access/lib/models/admin-mail/mail-template-draft.interface';
import { AdminMailApiService } from '@internal/contact-web-data-access/lib/services/admin-mail/admin-mail.service';
import type { AdminMailState } from '@internal/contact-web-data-access/lib/state/admin-mail/models/admin-mail-state.interface';

/**
 * Constant INITIAL_STATE
 *
 * @description
 * Nothing loaded, both call states idle.
 *
 * @type {AdminMailState}
 */
const INITIAL_STATE: AdminMailState = {
  settings: null,
  templates: [],
  loadCallState: idleCallState(),
  writeCallState: idleCallState(),
};

/**
 * Constant AdminMailStore
 *
 * @description
 * Mail settings and templates of the administration: read together, each template saved with its own version.
 * `conflict` flags a 412, after which the page reads the list again. The inbox uses `replyTemplates` too.
 */
export const AdminMailStore = signalStore(
  withState<AdminMailState>(INITIAL_STATE),
  withComputed((store) => ({
    loading: computed<boolean>((): boolean => store.loadCallState().status === 'pending'),
    writing: computed<boolean>((): boolean => store.writeCallState().status === 'pending'),
    writeError: computed<StoreError | null>((): StoreError | null => store.writeCallState().error),
    conflict: computed<boolean>((): boolean => store.writeCallState().error?.status === 412),
    // Templates offered when writing a reply.
    replyTemplates: computed<readonly AdminMailTemplate[]>((): readonly AdminMailTemplate[] =>
      store.templates().filter((item): boolean => item.kind === 'reply' && item.enabled),
    ),
  })),
  withMethods(
    (store, api: AdminMailApiService = inject<AdminMailApiService>(AdminMailApiService)) => {
      let generation: number = 0;

      /**
       * Function load
       *
       * @description
       * Reads the settings and the templates; only the newest reading is applied.
       *
       * @returns {Promise<void>} Completion of the reading.
       */
      const load = async (): Promise<void> => {
        const ticket: number = ++generation;
        patchState(store, { loadCallState: pendingCallState() });
        try {
          const read: { settings: AdminMailSettings; templates: AdminMailTemplate[] } =
            await firstValueFrom(
              forkJoin({ settings: api.settings(), templates: api.templates() }),
            );
          if (ticket !== generation) return;
          patchState(store, { ...read, loadCallState: successCallState() });
        } catch (error: unknown) {
          if (ticket !== generation) return;
          patchState(store, { loadCallState: errorCallState(toStoreError(error)) });
        }
      };

      /**
       * Function write
       *
       * @description
       * Runs a creation or a save and puts the stored template in the list.
       *
       * @param {Observable<AdminMailTemplate>} call - HTTP write.
       *
       * @returns {Promise<AdminMailTemplate | null>} Stored template, or `null` after a normalized failure.
       */
      const write = async (
        call: Observable<AdminMailTemplate>,
      ): Promise<AdminMailTemplate | null> => {
        patchState(store, { writeCallState: pendingCallState() });
        try {
          const stored: AdminMailTemplate = await firstValueFrom(call);
          const known: boolean = store.templates().some((item): boolean => item.id === stored.id);
          const settings: AdminMailSettings | null = store.settings();
          generation++;
          patchState(store, {
            templates: known
              ? store
                  .templates()
                  .map((item): AdminMailTemplate => (item.id === stored.id ? stored : item))
              : [...store.templates(), stored],
            // The settings show the state of this template.
            settings:
              settings && stored.kind === 'acknowledgement'
                ? { ...settings, acknowledgement: stored.enabled }
                : settings,
            writeCallState: successCallState(),
          });
          // The write overtook a reading, whose answer is now too old: read again.
          if (store.loading()) void load();
          return stored;
        } catch (error: unknown) {
          patchState(store, { writeCallState: errorCallState(toStoreError(error)) });
          return null;
        }
      };

      return {
        load,
        create: (draft: MailTemplateDraft): Promise<AdminMailTemplate | null> =>
          write(api.create(draft)),
        save: (
          template: AdminMailTemplate,
          draft: MailTemplateDraft,
        ): Promise<AdminMailTemplate | null> => write(api.revise(template, draft)),
        /**
         * Removes an added template, or brings a shipped text back; the list is then read again, because the
         * shipped text is known by the server only.
         *
         * @param {AdminMailTemplate} template - Template as last read.
         *
         * @returns {Promise<boolean>} Whether the server accepted the deletion.
         */
        async remove(template: AdminMailTemplate): Promise<boolean> {
          patchState(store, { writeCallState: pendingCallState() });
          try {
            await firstValueFrom(api.remove(template));
          } catch (error: unknown) {
            patchState(store, { writeCallState: errorCallState(toStoreError(error)) });
            return false;
          }
          patchState(store, { writeCallState: successCallState() });
          await load();
          return true;
        },
        /**
         * Clears the outcome of the latest write, for another template.
         *
         * @returns {void} Resets the call state.
         */
        resetWriteState(): void {
          if (!store.writing()) patchState(store, { writeCallState: idleCallState() });
        },
      };
    },
  ),
);

/**
 * Type AdminMailStoreType
 * @type AdminMailStoreType
 *
 * @description
 * Instance type of the mail SignalStore.
 *
 * @type {InstanceType<typeof AdminMailStore>}
 */
export type AdminMailStoreType = InstanceType<typeof AdminMailStore>;

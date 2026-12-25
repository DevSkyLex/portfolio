import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import {
  errorCallState,
  idleCallState,
  pendingCallState,
  successCallState,
  toStoreError,
} from '@vfortin/web-http';
import { firstValueFrom } from 'rxjs';
import type { AdminSiteSettings } from '@internal/content-web-data-access/lib/admin/models/admin-site-settings/admin-site-settings.interface';
import type { SiteSettingsDraft } from '@internal/content-web-data-access/lib/admin/models/site-settings-draft/site-settings-draft.interface';
import { AdminSiteSettingsApiService } from '@internal/content-web-data-access/lib/admin/services/admin-site-settings/admin-site-settings.service';
import type { AdminSiteSettingsState } from '@internal/content-web-data-access/lib/admin/state/admin-site-settings/models/admin-site-settings-state/admin-site-settings-state.interface';
import { toSiteSettingsRequest } from '@internal/content-web-data-access/lib/admin/utils/site-settings-draft/site-settings-draft.utils';

/**
 * Constant INITIAL_STATE
 *
 * @description
 * Nothing read, no call made.
 */
const INITIAL_STATE: AdminSiteSettingsState = {
  settings: null,
  loadCallState: idleCallState(),
  writeCallState: idleCallState(),
};

/**
 * Store AdminSiteSettingsStore
 *
 * @description
 * State of a page that edits the site settings, provided by the page: one read and its saves with
 * `If-Match` on the version last read or written; a 412 is `conflict`, offering a reload. A read
 * answered after a newer one, or after the page left, is ignored.
 */
export const AdminSiteSettingsStore = signalStore(
  withState<AdminSiteSettingsState>(INITIAL_STATE),
  withComputed((store) => ({
    loading: computed<boolean>((): boolean => store.loadCallState().status === 'pending'),
    writing: computed<boolean>((): boolean => store.writeCallState().status === 'pending'),
    conflict: computed<boolean>((): boolean => store.writeCallState().error?.status === 412),
    writeError: computed(() => store.writeCallState().error),
  })),
  withMethods(
    (
      store,
      api: AdminSiteSettingsApiService = inject<AdminSiteSettingsApiService>(
        AdminSiteSettingsApiService,
      ),
    ) => {
      let readGeneration: number = 0;
      return {
        cancelRead(): void {
          readGeneration++;
          patchState(store, { loadCallState: idleCallState() });
        },
        resetWriteState(): void {
          if (!store.writing()) patchState(store, { writeCallState: idleCallState() });
        },
        async load(): Promise<AdminSiteSettings | null> {
          const generation: number = ++readGeneration;
          patchState(store, { loadCallState: pendingCallState() });
          try {
            const settings: AdminSiteSettings = await firstValueFrom(api.get());
            if (generation !== readGeneration) return null;
            patchState(store, { settings, loadCallState: successCallState() });
            return settings;
          } catch (error) {
            if (generation === readGeneration)
              patchState(store, { loadCallState: errorCallState(toStoreError(error)) });
            return null;
          }
        },
        async save(draft: SiteSettingsDraft): Promise<AdminSiteSettings | null> {
          const current: AdminSiteSettings | null = store.settings();
          if (current === null || store.writing()) return null;
          patchState(store, { writeCallState: pendingCallState() });
          try {
            const settings: AdminSiteSettings = await firstValueFrom(
              api.revise(current, toSiteSettingsRequest(draft)),
            );
            patchState(store, { settings, writeCallState: successCallState() });
            return settings;
          } catch (error) {
            patchState(store, { writeCallState: errorCallState(toStoreError(error)) });
            return null;
          }
        },
      };
    },
  ),
);

/**
 * Type AdminSiteSettingsStoreType
 * @type AdminSiteSettingsStoreType
 *
 * @description
 * Instance type of `AdminSiteSettingsStore`.
 */
export type AdminSiteSettingsStoreType = InstanceType<typeof AdminSiteSettingsStore>;

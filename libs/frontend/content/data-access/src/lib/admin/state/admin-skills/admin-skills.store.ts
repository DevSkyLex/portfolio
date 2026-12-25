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
import type { AdminSkills } from '@internal/content-web-data-access/lib/admin/models/admin-skills/admin-skills.interface';
import type { SkillsDraft } from '@internal/content-web-data-access/lib/admin/models/skills-draft/skills-draft.interface';
import { AdminSkillsApiService } from '@internal/content-web-data-access/lib/admin/services/admin-skills/admin-skills.service';
import type { AdminSkillsState } from '@internal/content-web-data-access/lib/admin/state/admin-skills/models/admin-skills-state/admin-skills-state.interface';
import { toSkillsRequest } from '@internal/content-web-data-access/lib/admin/utils/skills-draft/skills-draft.utils';

/**
 * Constant INITIAL_STATE
 *
 * @description
 * Nothing read, no call made.
 */
const INITIAL_STATE: AdminSkillsState = {
  skills: null,
  loadCallState: idleCallState(),
  writeCallState: idleCallState(),
};

/**
 * Store AdminSkillsStore
 *
 * @description
 * State of a page that edits the skill groups, provided by the page: one read and its saves with
 * `If-Match` on the version last read or written; a 412 is `conflict`, offering a reload. A read
 * answered after a newer one, or after the page left, is ignored.
 */
export const AdminSkillsStore = signalStore(
  withState<AdminSkillsState>(INITIAL_STATE),
  withComputed((store) => ({
    loading: computed<boolean>((): boolean => store.loadCallState().status === 'pending'),
    writing: computed<boolean>((): boolean => store.writeCallState().status === 'pending'),
    conflict: computed<boolean>((): boolean => store.writeCallState().error?.status === 412),
    writeError: computed(() => store.writeCallState().error),
  })),
  withMethods(
    (store, api: AdminSkillsApiService = inject<AdminSkillsApiService>(AdminSkillsApiService)) => {
      let readGeneration: number = 0;
      return {
        cancelRead(): void {
          readGeneration++;
          patchState(store, { loadCallState: idleCallState() });
        },
        resetWriteState(): void {
          if (!store.writing()) patchState(store, { writeCallState: idleCallState() });
        },
        async load(): Promise<AdminSkills | null> {
          const generation: number = ++readGeneration;
          patchState(store, { loadCallState: pendingCallState() });
          try {
            const skills: AdminSkills = await firstValueFrom(api.get());
            if (generation !== readGeneration) return null;
            patchState(store, { skills, loadCallState: successCallState() });
            return skills;
          } catch (error) {
            if (generation === readGeneration)
              patchState(store, { loadCallState: errorCallState(toStoreError(error)) });
            return null;
          }
        },
        async save(draft: SkillsDraft): Promise<AdminSkills | null> {
          const current: AdminSkills | null = store.skills();
          if (current === null || store.writing()) return null;
          patchState(store, { writeCallState: pendingCallState() });
          try {
            const skills: AdminSkills = await firstValueFrom(
              api.revise(current, toSkillsRequest(draft)),
            );
            patchState(store, { skills, writeCallState: successCallState() });
            return skills;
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
 * Type AdminSkillsStoreType
 * @type AdminSkillsStoreType
 *
 * @description
 * Instance type of `AdminSkillsStore`.
 */
export type AdminSkillsStoreType = InstanceType<typeof AdminSkillsStore>;

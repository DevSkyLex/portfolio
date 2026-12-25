import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import {
  errorCallState,
  idleCallState,
  pendingCallState,
  successCallState,
  toStoreError,
} from '@vfortin/web-http';
import type { EditorialArticle, SiteLocale } from '@vfortin/content-web-model';
import { type Observable, firstValueFrom, map } from 'rxjs';
import type { AdminProject } from '@internal/content-web-data-access/lib/admin/models/admin-project/admin-project.type';
import type { AdminProjectList } from '@internal/content-web-data-access/lib/admin/models/admin-project-list/admin-project-list.interface';
import type { AdminProjectsState } from '@internal/content-web-data-access/lib/admin/state/admin-projects/models/admin-projects-state/admin-projects-state.interface';
import type { ProjectDraft } from '@internal/content-web-data-access/lib/admin/models/project-draft/project-draft.interface';
import {
  toProjectDraft,
  toRevisionRequest,
} from '@internal/content-web-data-access/lib/admin/utils/project-draft/project-draft.utils';
import { AdminProjectsApiService } from '@internal/content-web-data-access/lib/admin/services/admin-projects/admin-projects.service';

/**
 * Constant INITIAL_STATE
 *
 * @description
 * Empty project collection with every asynchronous call state idle.
 *
 * @type {AdminProjectsState}
 */
const INITIAL_STATE: AdminProjectsState = {
  version: 0,
  projects: [],
  loadCallState: idleCallState(),
  writeCallState: idleCallState(),
  previewCallState: idleCallState(),
};

/**
 * Constant AdminProjectsStore
 *
 * @description
 * Page-scoped SignalStore for project listing, editing, publication, order, copy, deletion, preview and
 * request status.
 *
 * @type {typeof AdminProjectsStore}
 */
export const AdminProjectsStore = signalStore(
  withState<AdminProjectsState>(INITIAL_STATE),
  withComputed((store) => ({
    loading: computed<boolean>((): boolean => store.loadCallState().status === 'pending'),
    writing: computed<boolean>((): boolean => store.writeCallState().status === 'pending'),
    previewing: computed<boolean>((): boolean => store.previewCallState().status === 'pending'),
    /**
     * Property conflict
     * @readonly
     *
     * @description
     * Whether the latest write failed because the project or list version is stale (HTTP 412).
     *
     * @type {Signal<boolean>}
     */
    conflict: computed<boolean>((): boolean => store.writeCallState().error?.status === 412),
    writeError: computed(() => store.writeCallState().error),
  })),
  withMethods(
    (
      store,
      api: AdminProjectsApiService = inject<AdminProjectsApiService>(AdminProjectsApiService),
    ) => {
      let readGeneration: number = 0;
      let previewGeneration: number = 0;

      /**
       * Function replace
       *
       * @description
       * Adds or replaces the returned project in the collection.
       *
       * @param {AdminProject} project - Project returned by a successful write.
       *
       * @returns {void} Updates the store state in place.
       */
      const replace: (project: AdminProject) => void = (project: AdminProject): void =>
        patchState(store, {
          projects: store.projects().some((p: AdminProject): boolean => p.id === project.id)
            ? store
                .projects()
                .map((p: AdminProject): AdminProject => (p.id === project.id ? project : p))
            : [...store.projects(), project],
        });

      /**
       * Function replaceList
       *
       * @description
       * Stores a list with its version.
       *
       * @param {AdminProjectList} list - List received from the API.
       *
       * @returns {void} Updates the store state in place.
       */
      const replaceList: (list: AdminProjectList) => void = (list: AdminProjectList): void =>
        patchState(store, { version: list.version, projects: list.projects });

      /**
       * Function refreshList
       *
       * @description
       * Reads the list again after a copy or a deletion, whose answers carry no list version. A failure
       * is not one of the write: the list keeps its known version, and the next move ends in a conflict.
       *
       * @returns {Promise<void>} Resolves once the list is read or the read has failed.
       */
      const refreshList: () => Promise<void> = async (): Promise<void> => {
        const generation: number = readGeneration;
        try {
          const list: AdminProjectList = await firstValueFrom(api.versionedList());
          if (generation === readGeneration) replaceList(list);
        } catch {
          return;
        }
      };

      /**
       * Function write
       *
       * @description
       * Runs one write with pending/success/error state transitions and returns `null` after normalizing a request failure.
       *
       * @param {Observable<T>} call - HTTP operation.
       * @param {(result: T) => void | Promise<void>} apply - Applies its result to the collection.
       *
       * @returns {Promise<T | null>} Result or `null` when the observable errors.
       */
      const write: <T>(
        call: Observable<T>,
        apply: (result: T) => void | Promise<void>,
      ) => Promise<T | null> = async <T>(
        call: Observable<T>,
        apply: (result: T) => void | Promise<void>,
      ): Promise<T | null> => {
        patchState(store, { writeCallState: pendingCallState() });
        try {
          const result: T = await firstValueFrom(call);
          await apply(result);
          patchState(store, { writeCallState: successCallState() });
          return result;
        } catch (error) {
          patchState(store, { writeCallState: errorCallState(toStoreError(error)) });
          return null;
        }
      };

      return {
        cancelRead(): void {
          readGeneration++;
          patchState(store, { loadCallState: idleCallState() });
        },
        resetWriteState(): void {
          if (!store.writing()) patchState(store, { writeCallState: idleCallState() });
        },
        async load(): Promise<void> {
          const generation: number = ++readGeneration;
          patchState(store, { loadCallState: pendingCallState() });
          try {
            const list: AdminProjectList = await firstValueFrom(api.versionedList());
            if (generation !== readGeneration) return;
            replaceList(list);
            patchState(store, { loadCallState: successCallState() });
          } catch (error) {
            if (generation === readGeneration)
              patchState(store, { loadCallState: errorCallState(toStoreError(error)) });
          }
        },
        async loadOne(id: string): Promise<AdminProject | null> {
          const generation: number = ++readGeneration;
          patchState(store, { loadCallState: pendingCallState() });
          try {
            const project: AdminProject = await firstValueFrom(api.get(id));
            if (generation !== readGeneration) return null;
            patchState(store, {
              projects: store
                .projects()
                .some((item: AdminProject): boolean => item.id === project.id)
                ? store
                    .projects()
                    .map((item: AdminProject): AdminProject =>
                      item.id === project.id ? project : item,
                    )
                : [...store.projects(), project],
              loadCallState: successCallState(),
            });
            return project;
          } catch (error) {
            if (generation === readGeneration)
              patchState(store, { loadCallState: errorCallState(toStoreError(error)) });
            return null;
          }
        },
        /**
         * Method create
         *
         * @description
         * Adds the draft as a new project, appended to the collection on success.
         *
         * @param {ProjectDraft} draft - Form values of the new project.
         *
         * @returns {Promise<AdminProject | null>} Created project, or `null` on failure.
         */
        create(draft: ProjectDraft): Promise<AdminProject | null> {
          return write(api.create(toRevisionRequest(draft)), replace);
        },
        save(project: AdminProject, draft: ProjectDraft): Promise<AdminProject | null> {
          return write(api.revise(project.id, project.version, toRevisionRequest(draft)), replace);
        },
        publish(project: AdminProject): Promise<AdminProject | null> {
          return write(api.publish(project.id, project.version), replace);
        },
        unpublish(project: AdminProject): Promise<AdminProject | null> {
          return write(api.unpublish(project.id, project.version), replace);
        },
        /**
         * Method feature
         *
         * @description
         * Sets the home-page feature of a project through a revision of its own current values
         * (`If-Match` on its version), the editor's round trip; status and position are kept (D36).
         *
         * @param {AdminProject} project - Project in its latest loaded version.
         * @param {boolean} featured - Wanted feature.
         *
         * @returns {Promise<AdminProject | null>} Revised project, or `null` on failure.
         */
        feature(project: AdminProject, featured: boolean): Promise<AdminProject | null> {
          return write(
            api.revise(
              project.id,
              project.version,
              toRevisionRequest({ ...toProjectDraft(project), featured }),
            ),
            replace,
          );
        },
        /**
         * Method move
         *
         * @description
         * Moves a publication within the complete list at once and stores the order; a refused order
         * restores the previous one (D62).
         *
         * @param {number} from - Current index in `projects`.
         * @param {number} to - Wanted index.
         *
         * @returns {Promise<AdminProjectList | null>} Stored list, or `null` on failure or without a move.
         */
        async move(from: number, to: number): Promise<AdminProjectList | null> {
          const before: readonly AdminProject[] = store.projects();
          if (store.writing() || from === to || !before[from] || to < 0 || to >= before.length)
            return null;
          const next: AdminProject[] = [...before];
          const [moved] = next.splice(from, 1);
          if (moved) next.splice(to, 0, moved);
          patchState(store, { projects: next });
          const ids: string[] = next.map((project: AdminProject): string => project.id);
          const result: AdminProjectList | null = await write(
            api.reorder(store.version(), ids),
            replaceList,
          );
          if (!result) patchState(store, { projects: before });
          return result;
        },
        /**
         * Method duplicate
         *
         * @description
         * Copies a publication into a new draft, added at the end of the list.
         *
         * @param {AdminProject} project - Publication to copy.
         *
         * @returns {Promise<AdminProject | null>} Created draft, or `null` on failure.
         */
        duplicate(project: AdminProject): Promise<AdminProject | null> {
          return write(api.duplicate(project.id), async (copy: AdminProject): Promise<void> => {
            replace(copy);
            await refreshList();
          });
        },
        /**
         * Method remove
         *
         * @description
         * Deletes a draft with `If-Match` on its version; a published one is refused (409).
         *
         * @param {AdminProject} project - Draft in its latest loaded version.
         *
         * @returns {Promise<AdminProject | null>} Deleted draft, or `null` on failure.
         */
        remove(project: AdminProject): Promise<AdminProject | null> {
          return write(
            api.remove(project.id, project.version).pipe(map((): AdminProject => project)),
            async (): Promise<void> => {
              patchState(store, {
                projects: store
                  .projects()
                  .filter((item: AdminProject): boolean => item.id !== project.id),
              });
              await refreshList();
            },
          );
        },
        /**
         * Method preview
         *
         * @description
         * Reads the stored publication as its public page shows it; a later call discards this one.
         *
         * @param {string} id - Publication to preview.
         * @param {SiteLocale} locale - Language of the page.
         *
         * @returns {Promise<EditorialArticle | null>} View model, or `null` when discarded or failed.
         */
        async preview(id: string, locale: SiteLocale): Promise<EditorialArticle | null> {
          const generation: number = ++previewGeneration;
          patchState(store, { previewCallState: pendingCallState() });
          try {
            const article: EditorialArticle = await firstValueFrom(api.preview(id, locale));
            if (generation !== previewGeneration) return null;
            patchState(store, { previewCallState: successCallState() });
            return article;
          } catch (error) {
            if (generation === previewGeneration)
              patchState(store, { previewCallState: errorCallState(toStoreError(error)) });
            return null;
          }
        },
      };
    },
  ),
);

/**
 * Type AdminProjectsStoreType
 * @type AdminProjectsStoreType
 *
 * @description
 * Instance type exposing the project SignalStore state, computed selectors, and page commands.
 *
 * @type {InstanceType<typeof AdminProjectsStore>}
 */
export type AdminProjectsStoreType = InstanceType<typeof AdminProjectsStore>;

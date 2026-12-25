import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
  type InputSignal,
  type InputSignalWithTransform,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  type AdminMedia,
  type AdminTimelineEntry,
  type AdminTimelineList,
  AdminMediaApiService,
  AdminTimelineApiService,
  AdminTimelineStore,
  type TimelineKind,
  emptyTimelineEntryDraft,
  toTimelineEntryDraft,
} from '@vfortin/content-web-data-access/admin';
import {
  ButtonDirective,
  ConfirmDialogService,
  FormAlertsComponent,
  modalOpen,
  PAGE_HEADER_IMPORTS,
  savedId,
  SkeletonDirective,
  ToastService,
} from '@vfortin/ui';
import { TIMELINE_KIND_TEXTS } from '@internal/content-web-feature-admin/lib/constants/timeline-kind-texts.constants';
import type { TimelineKindTexts } from '@internal/content-web-feature-admin/lib/models/timeline-kind-texts/timeline-kind-texts.interface';
import type { ArticleImageUpload } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/article-image-upload.type';
import type { TimelineEntryFormValues } from '@internal/content-web-feature-admin/lib/ui/forms/timeline-entry-form/models/timeline-entry-form-values.model';
import { TimelineEntryFormComponent } from '@internal/content-web-feature-admin/lib/ui/forms/timeline-entry-form/timeline-entry-form.component';
import { mediaUploadError } from '@internal/content-web-feature-admin/lib/utils/media-upload-error/media-upload-error.utils';
import { timelineDocumentTitle } from '@internal/content-web-feature-admin/lib/utils/timeline-document-title/timeline-document-title.utils';
import { timelinePeriod } from '@internal/content-web-feature-admin/lib/utils/timeline-period/timeline-period.utils';
import { withSiteRebuildNotice } from '@internal/content-web-feature-admin/lib/utils/site-rebuild/site-rebuild.utils';
import { timelinePlaces } from '@internal/content-web-feature-admin/lib/utils/timeline-places/timeline-places.utils';
import { type Subscription, firstValueFrom, forkJoin } from 'rxjs';

/**
 * Component AdminTimelineEditPageComponent
 * @class AdminTimelineEditPageComponent
 *
 * @description
 * Editor of an education or experience entry, or of a new one at `new`: the page header with
 * the link back to the list, the title, the period and version, and « Supprimer », then the form in
 * settings sections. Uploads the logo and keeps its media beside the entry's, so that a new one shows
 * before saving. Saves with `If-Match` (Ctrl/Cmd+S, the save bar), gives the page the address of an
 * entry it creates without moving it, deletes after a danger confirmation and asks before leaving a dirty form. The save
 * bar says that a save succeeded, toasts report a creation, a deletion and every failure; a version
 * conflict stays an inline alert offering to reload, a missing entry (404) links back to the list. Copy
 * is French source with English targets.
 */
@Component({
  selector: 'content-admin-timeline-edit-page',
  imports: [
    ButtonDirective,
    FormAlertsComponent,
    PAGE_HEADER_IMPORTS,
    RouterLink,
    SkeletonDirective,
    TimelineEntryFormComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AdminTimelineStore],
  host: {
    class: 'flex min-h-dvh flex-col',
    '(window:keydown.control.s)': 'shortcut($event)',
    '(window:keydown.meta.s)': 'shortcut($event)',
    '(window:beforeunload)': 'beforeUnload($event)',
  },
  templateUrl: './admin-timeline-edit-page.component.html',
})
export class AdminTimelineEditPageComponent {
  // #region Properties
  /**
   * Property kind
   * @readonly
   *
   * @description
   * Kind of the route, from its `data`.
   *
   * @type {InputSignal<TimelineKind>}
   */
  public readonly kind: InputSignal<TimelineKind> = input.required<TimelineKind>();

  /**
   * Property id
   * @readonly
   *
   * @description
   * Entry identifier from the route, none for an entry that is not saved yet.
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
   * Page-scoped entry state and commands.
   *
   * @type {InstanceType<typeof AdminTimelineStore>}
   */
  protected readonly store: InstanceType<typeof AdminTimelineStore> =
    inject<InstanceType<typeof AdminTimelineStore>>(AdminTimelineStore);

  /**
   * Property entry
   * @readonly
   *
   * @description
   * Entry as last loaded or written, `null` before a load or while creating.
   *
   * @type {WritableSignal<AdminTimelineEntry | null>}
   */
  protected readonly entry: WritableSignal<AdminTimelineEntry | null> =
    signal<AdminTimelineEntry | null>(null);

  /**
   * Property creating
   * @readonly
   *
   * @description
   * Whether the page holds an entry that is not saved yet; its first save ends it, before the address changes.
   *
   * @type {Signal<boolean>}
   */
  protected readonly creating: Signal<boolean> = computed<boolean>(
    (): boolean => !this.id() && !this.entry(),
  );

  /**
   * Property texts
   * @readonly
   *
   * @description
   * Copy of the kind.
   *
   * @type {Signal<TimelineKindTexts>}
   */
  protected readonly texts: Signal<TimelineKindTexts> = computed<TimelineKindTexts>(
    (): TimelineKindTexts => TIMELINE_KIND_TEXTS[this.kind()],
  );

  /**
   * Property heading
   * @readonly
   *
   * @description
   * French title of the loaded entry, the kind's « Nouvelle… », « Entrée » once a load failed, `null`
   * while it runs.
   *
   * @type {Signal<string | null>}
   */
  protected readonly heading: Signal<string | null> = computed<string | null>((): string | null => {
    const entry: AdminTimelineEntry | null = this.entry();
    if (entry) return entry.title.fr;
    if (this.creating()) return this.texts().create;
    return this.store.loadCallState().error
      ? $localize`:@@admin.timeline.editor.entry:Entrée`
      : null;
  });

  /**
   * Property values
   * @readonly
   *
   * @description
   * Form values: the loaded entry's, an empty draft while creating, `null` before a load.
   *
   * @type {Signal<TimelineEntryFormValues | null>}
   */
  protected readonly values: Signal<TimelineEntryFormValues | null> =
    computed<TimelineEntryFormValues | null>((): TimelineEntryFormValues | null => {
      const entry: AdminTimelineEntry | null = this.entry();
      if (entry) return toTimelineEntryDraft(entry);
      return this.creating() ? emptyTimelineEntryDraft() : null;
    });

  /**
   * Property serverErrors
   * @readonly
   *
   * @description
   * Fields refused by the last write. The API names no field when it refuses the media of a logo
   * (purged since its upload, or a video): the error is put on the logo here.
   *
   * @access protected
   * @type {Signal<readonly { readonly field: string; readonly message: string }[]>}
   */
  protected readonly serverErrors: Signal<
    readonly { readonly field: string; readonly message: string }[]
  > = computed<readonly { readonly field: string; readonly message: string }[]>(
    (): readonly { readonly field: string; readonly message: string }[] => {
      const error: ReturnType<typeof this.store.writeError> = this.store.writeError();
      return error?.code === 'content.media-not-found' || error?.code === 'content.cover-not-image'
        ? [
            {
              field: 'logo',
              message: $localize`:@@admin.timeline.form.error.logo:Cette image n’est plus utilisable. Envoyez-la de nouveau.`,
            },
          ]
        : (error?.fieldErrors ?? []);
    },
  );

  /**
   * Property period
   * @readonly
   *
   * @description
   * Period of the loaded entry for the header meta line.
   *
   * @type {Signal<string>}
   */
  protected readonly period: Signal<string> = computed<string>((): string => {
    const entry: AdminTimelineEntry | null = this.entry();
    return entry ? timelinePeriod(entry.start, entry.end) : '';
  });

  /**
   * Property form
   * @readonly
   *
   * @description
   * Entry form, once values exist.
   *
   * @type {Signal<TimelineEntryFormComponent | undefined>}
   */
  private readonly form: Signal<TimelineEntryFormComponent | undefined> = viewChild<
    TimelineEntryFormComponent | undefined
  >(TimelineEntryFormComponent);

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
   * Property leaving
   *
   * @description
   * Set while a creation or a deletion moves to its address, so that it passes the leave guard.
   *
   * @type {boolean}
   */
  private leaving: boolean = false;

  /**
   * Property places
   * @readonly
   *
   * @description
   * Places already written in the experiences and the education entries, offered by the « Lieu »
   * field; loaded once with the page, the defaults until then or on failure.
   *
   * @type {WritableSignal<ReturnType<typeof timelinePlaces>>}
   */
  protected readonly places: WritableSignal<ReturnType<typeof timelinePlaces>> = signal<
    ReturnType<typeof timelinePlaces>
  >(timelinePlaces([]));

  /**
   * Property api
   * @readonly
   *
   * @description
   * Lists of both kinds, read once for the place suggestions.
   *
   * @type {AdminTimelineApiService}
   */
  private readonly api: AdminTimelineApiService =
    inject<AdminTimelineApiService>(AdminTimelineApiService);

  /**
   * Property mediaApi
   * @readonly
   *
   * @description
   * Uploads the logo.
   *
   * @type {AdminMediaApiService}
   */
  private readonly mediaApi: AdminMediaApiService =
    inject<AdminMediaApiService>(AdminMediaApiService);

  /**
   * Property uploaded
   * @readonly
   *
   * @description
   * Media uploaded on this page, by id, until a saved entry lists them.
   *
   * @type {WritableSignal<ReadonlyMap<string, AdminMedia>>}
   */
  private readonly uploaded: WritableSignal<ReadonlyMap<string, AdminMedia>> = signal<
    ReadonlyMap<string, AdminMedia>
  >(new Map<string, AdminMedia>());

  /**
   * Property media
   * @readonly
   *
   * @description
   * Media known to the editor: the entry's and the ones uploaded since it loaded.
   *
   * @type {Signal<ReadonlyMap<string, AdminMedia>>}
   */
  protected readonly media: Signal<ReadonlyMap<string, AdminMedia>> = computed<
    ReadonlyMap<string, AdminMedia>
  >((): ReadonlyMap<string, AdminMedia> => {
    const known: Map<string, AdminMedia> = new Map<string, AdminMedia>(this.uploaded());
    for (const item of this.entry()?.media ?? []) known.set(item.id, item);
    return known;
  });

  /**
   * Property upload
   * @readonly
   *
   * @description
   * Image upload given to the form: stores the file, remembers the media and resolves to it, or rejects
   * with a readable reason.
   *
   * @type {ArticleImageUpload}
   */
  protected readonly upload: ArticleImageUpload = async (file: File): Promise<AdminMedia> => {
    try {
      const media: AdminMedia = await firstValueFrom(this.mediaApi.upload(file));
      this.uploaded.update(
        (known: ReadonlyMap<string, AdminMedia>): ReadonlyMap<string, AdminMedia> =>
          new Map<string, AdminMedia>(known).set(media.id, media),
      );
      return media;
    } catch (error) {
      throw new Error(mediaUploadError(error));
    }
  };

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
   * Editor route, base of the relative navigations.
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
   * Asks before a deletion and before leaving a dirty form.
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
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Replaces the projection for every routed kind and identity, ignoring obsolete answers, and
   * follows the document title.
   */
  public constructor() {
    const destroy: DestroyRef = inject<DestroyRef>(DestroyRef);
    effect((onCleanup): void => {
      const kind: TimelineKind = this.kind();
      const id: string | undefined = this.id();
      let active: boolean = true;
      onCleanup((): void => {
        active = false;
      });
      untracked((): void => {
        if (id !== undefined && id === this.entry()?.id) return;
        this.entry.set(null);
        this.store.resetWriteState();
        if (id === undefined) return;
        void this.store.loadOne(kind, id).then((entry: AdminTimelineEntry | null): void => {
          if (active && entry) this.entry.set(entry);
        });
      });
    });
    // Both kinds: an internship and a job often share a city.
    const places: Subscription = forkJoin([
      this.api.list('experience'),
      this.api.list('education'),
    ]).subscribe({
      next: (lists: AdminTimelineList[]): void =>
        this.places.set(timelinePlaces(lists.flatMap((list: AdminTimelineList) => list.entries))),
      error: (): void => undefined,
    });
    destroy.onDestroy((): void => places.unsubscribe());
    destroy.onDestroy((): void => this.store.cancelRead());
    this.followTitle();
  }
  // #endregion

  // #region Methods
  /**
   * Method canLeave
   *
   * @description
   * Blocks navigation during writes and asks before discarding a dirty form.
   *
   * @returns {Promise<boolean>} Whether route deactivation is accepted.
   */
  public async canLeave(): Promise<boolean> {
    if (this.leaving) return true;
    if (this.store.writing()) return false;
    if (!this.dirty()) return true;
    const accepted: boolean = await this.confirmations.confirm({
      title: $localize`:@@admin.timeline.confirm.leave.title:Quitter sans enregistrer\u00a0?`,
      description: $localize`:@@admin.timeline.confirm.changesLost:Les modifications de cette entrée seront perdues.`,
      confirmLabel: $localize`:@@admin.timeline.confirm.leave.confirm:Quitter`,
      cancelLabel: $localize`:@@admin.timeline.confirm.keepEditing:Continuer la modification`,
      tone: 'danger',
    });
    return accepted && !this.store.writing();
  }

  /**
   * Method beforeUnload
   *
   * @description
   * Requests the browser's exit warning while a dirty form or a write needs protection.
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
   * Submits the form on Ctrl+S / Cmd+S instead of the browser's "save page", when there is something
   * to save and no dialog is open.
   *
   * @param {Event} event - Keyboard event.
   */
  protected shortcut(event: Event): void {
    event.preventDefault();
    if (modalOpen(this.document)) return;
    const form: TimelineEntryFormComponent | undefined = this.form();
    if (form && (form.dirty() || this.creating())) form.submit();
  }

  /**
   * Method reload
   * @method reload
   *
   * @description
   * Loads the entry again; a successful answer resets the form and clears the conflict.
   *
   * @returns {Promise<void>} Completion after the load.
   */
  protected async reload(): Promise<void> {
    const id: string | undefined = this.id();
    if (this.store.writing() || id === undefined) return;
    const entry: AdminTimelineEntry | null = await this.store.loadOne(this.kind(), id);
    if (entry && id === this.id()) {
      this.store.resetWriteState();
      this.entry.set(entry);
    }
  }

  /**
   * Method save
   * @method save
   *
   * @description
   * Creates the entry, then gives the page its address, or saves it with `If-Match`: the answer resets the
   * form, which stays with its focus, and the save bar confirms it. A toast reports a creation or a failure.
   *
   * @param {TimelineEntryFormValues} values - Valid values from the form.
   *
   * @returns {Promise<void>} Completion after the request.
   */
  protected async save(values: TimelineEntryFormValues): Promise<void> {
    if (this.store.writing()) return;
    const current: AdminTimelineEntry | null = this.entry();
    if (this.creating()) {
      const created: AdminTimelineEntry | null = await this.store.create(this.kind(), values);
      if (!created) {
        this.reportFailure();
        return;
      }
      this.toasts.success(
        $localize`:@@admin.timeline.toast.created:«\u00a0${created.title.fr}:title:\u00a0» ajoutée.`,
        {
          description: withSiteRebuildNotice(),
        },
      );
      this.entry.set(created);
      this.leaving = true;
      await this.router.navigate(['..', created.id], {
        relativeTo: this.route,
        replaceUrl: true,
        scroll: 'manual',
      });
      this.leaving = false;
      return;
    }
    if (!current) return;
    const saved: AdminTimelineEntry | null = await this.store.save(current, values);
    if (saved) {
      this.entry.set(saved);
    } else {
      this.reportFailure();
    }
  }

  /**
   * Method remove
   * @method remove
   *
   * @description
   * Deletes the entry once confirmed, then returns to the list.
   *
   * @returns {Promise<void>} Completion after the request.
   */
  protected async remove(): Promise<void> {
    const entry: AdminTimelineEntry | null = this.entry();
    if (!entry || this.store.writing()) return;
    const confirmed: boolean = await this.confirmations.confirm({
      title: $localize`:@@admin.timeline.confirm.delete.title:Supprimer «\u00a0${entry.title.fr}:title:\u00a0»\u00a0?`,
      description: $localize`:@@admin.timeline.confirm.delete.consequence:Elle disparaîtra du site public. Cette action est définitive.`,
      confirmLabel: $localize`:@@admin.timeline.action.delete:Supprimer`,
      cancelLabel: $localize`:@@admin.timeline.action.cancel:Annuler`,
      tone: 'danger',
    });
    if (!confirmed) return;
    if (await this.store.remove(entry)) {
      this.toasts.success(
        $localize`:@@admin.timeline.toast.deleted:«\u00a0${entry.title.fr}:title:\u00a0» supprimée.`,
        {
          description: withSiteRebuildNotice(),
        },
      );
      this.leaving = true;
      await this.router.navigate(['..'], { relativeTo: this.route });
    } else {
      this.reportFailure();
    }
  }

  /**
   * Method reportFailure
   *
   * @description
   * Toasts a failed write; a version conflict is left to the inline alert, and field errors stay on
   * their fields with a short toast.
   */
  private reportFailure(): void {
    const error: { readonly message: string; readonly code: string | null } | null =
      this.store.writeError();
    if (!error || this.store.conflict()) return;
    // TIMELINE_ERROR_CODES.incomplete: the browser imports no value from the contracts (D10).
    if (error.code === 'content.timeline-entry-incomplete') {
      this.toasts.error($localize`:@@admin.timeline.toast.incomplete:Complétez les deux langues.`, {
        description: $localize`:@@admin.timeline.toast.incompleteHint:Une entrée est publiée dès son enregistrement, en français et en anglais.`,
      });
      return;
    }
    this.toasts.error(error.message);
  }

  /**
   * Method followTitle
   *
   * @description
   * Names the document after the entry once loaded, after a new entry, or after a missing one.
   */
  private followTitle(): void {
    const title: Title = inject<Title>(Title);
    effect((): void => {
      // The router puts the title of the route at each address.
      this.id();
      const texts: TimelineKindTexts = this.texts();
      const current: AdminTimelineEntry | null = this.entry();
      const missing: boolean = !current && this.store.loadCallState().error?.status === 404;
      const name: string | null = current
        ? current.title.fr
        : this.creating()
          ? texts.create
          : missing
            ? $localize`:@@admin.timeline.title.missing:Entrée introuvable`
            : null;
      if (name) title.setTitle(timelineDocumentTitle(texts.section, name));
    });
  }
  // #endregion
}

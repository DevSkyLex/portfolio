import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  computed,
  inject,
  viewChild,
  type Signal,
} from '@angular/core';
import {
  AdminProjectsStore,
  AdminSkillsStore,
  toSkillsDraft,
  type AdminProjectsStoreType,
  type AdminSkills,
  type AdminSkillsStoreType,
  type SkillGroupDraft,
} from '@vfortin/content-web-data-access/admin';
import {
  ConfirmDialogService,
  FormAlertsComponent,
  modalOpen,
  PAGE_HEADER_IMPORTS,
  ToastService,
} from '@vfortin/ui';
import type { SkillsFormValues } from '@internal/content-web-feature-admin/lib/ui/forms/skills-form/models/skills-form-values.model';
import { SkillsFormComponent } from '@internal/content-web-feature-admin/lib/ui/forms/skills-form/skills-form.component';
import { siteSkillGroups } from '@internal/content-web-feature-admin/lib/utils/site-skill-groups/site-skill-groups.utils';

/**
 * Component AdminSkillsPageComponent
 * @class AdminSkillsPageComponent
 *
 * @description
 * « Ce que je fais » page: the form of the groups of technologies of the home page. The save bar confirms a save, a
 * toast reports a failure, and a stale version shows the conflict alert with a reload. While nothing is stored the site
 * draws the groups from the projects: the page reads them when the owner asks to start from those groups.
 */
@Component({
  selector: 'content-admin-skills-page',
  imports: [FormAlertsComponent, PAGE_HEADER_IMPORTS, SkillsFormComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AdminProjectsStore, AdminSkillsStore],
  host: {
    class: 'flex min-h-dvh flex-col',
    '(window:keydown.control.s)': 'shortcut($event)',
    '(window:keydown.meta.s)': 'shortcut($event)',
    '(window:beforeunload)': 'beforeUnload($event)',
  },
  templateUrl: './admin-skills-page.component.html',
})
export class AdminSkillsPageComponent {
  // #region Properties
  /**
   * Property store
   * @readonly
   *
   * @description
   * Page-scoped groups.
   *
   * @type {AdminSkillsStoreType}
   */
  protected readonly store: AdminSkillsStoreType = inject<AdminSkillsStoreType>(AdminSkillsStore);

  /**
   * Property projects
   * @readonly
   *
   * @description
   * Page-scoped publications, read only to know the groups that the site draws by itself.
   *
   * @type {AdminProjectsStoreType}
   */
  protected readonly projects: AdminProjectsStoreType =
    inject<AdminProjectsStoreType>(AdminProjectsStore);

  /**
   * Property values
   * @readonly
   *
   * @description
   * Form values of the stored groups, `null` before the read.
   *
   * @type {Signal<SkillsFormValues | null>}
   */
  protected readonly values: Signal<SkillsFormValues | null> = computed<SkillsFormValues | null>(
    (): SkillsFormValues | null => {
      const skills: AdminSkills | null = this.store.skills();
      return skills ? toSkillsDraft(skills) : null;
    },
  );

  /**
   * Property form
   * @readonly
   *
   * @description
   * Form once the groups are read.
   *
   * @type {Signal<SkillsFormComponent | undefined>}
   */
  private readonly form: Signal<SkillsFormComponent | undefined> = viewChild<
    SkillsFormComponent | undefined
  >(SkillsFormComponent);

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
   * Confirmation dialog of leaving with changes.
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
   * Notices of a failed save or read.
   *
   * @type {ToastService}
   */
  private readonly toasts: ToastService = inject<ToastService>(ToastService);

  /**
   * Property lifetime
   * @readonly
   *
   * @description
   * Lifetime of the page, whose end cancels its reads.
   *
   * @type {DestroyRef}
   */
  private readonly lifetime: DestroyRef = inject<DestroyRef>(DestroyRef);
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Reads the groups, and ignores a late answer once the page left.
   */
  public constructor() {
    void this.store.load();
    this.lifetime.onDestroy((): void => {
      this.store.cancelRead();
      this.projects.cancelRead();
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method canLeave
   * @method canLeave
   *
   * @description
   * Lets the router leave, after confirmation when the form holds unsaved changes (`leaveProjectEditor`).
   *
   * @returns {Promise<boolean>} Whether to leave.
   */
  public async canLeave(): Promise<boolean> {
    if (this.store.writing()) return false;
    if (!this.dirty()) return true;
    const accepted: boolean = await this.confirmations.confirm({
      title: $localize`:@@admin.skills.leave.title:Quitter sans enregistrer\u00a0?`,
      description: $localize`:@@admin.skills.discard.description:Les modifications des groupes seront perdues.`,
      confirmLabel: $localize`:@@admin.skills.leave.confirm:Quitter`,
      cancelLabel: $localize`:@@admin.skills.keepEditing:Continuer la modification`,
      tone: 'danger',
    });
    return accepted && !this.store.writing();
  }

  /**
   * Method beforeUnload
   * @method beforeUnload
   *
   * @description
   * Asks the browser to confirm leaving with unsaved changes or a running save.
   *
   * @param {BeforeUnloadEvent} event - Unload event.
   *
   * @returns {void}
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
   * Saves with Ctrl+S or Cmd+S when the form holds changes and no dialog is open.
   *
   * @param {Event} event - Keyboard event.
   *
   * @returns {void}
   */
  protected shortcut(event: Event): void {
    event.preventDefault();
    if (modalOpen(this.document)) return;
    const form: SkillsFormComponent | undefined = this.form();
    if (form?.dirty()) form.submit();
  }

  /**
   * Method reload
   * @method reload
   *
   * @description
   * Reads the groups again, which clears a conflict.
   *
   * @returns {Promise<void>} Completion.
   */
  protected async reload(): Promise<void> {
    if (this.store.writing()) return;
    if (await this.store.load()) this.store.resetWriteState();
  }

  /**
   * Method save
   * @method save
   *
   * @description
   * Saves the groups: the save bar confirms a success and a toast reports a failure; the alert shows a conflict instead.
   *
   * @param {SkillsFormValues} values - Form values.
   *
   * @returns {Promise<void>} Completion.
   */
  protected async save(values: SkillsFormValues): Promise<void> {
    if (this.store.writing()) return;
    if (await this.store.save(values)) return;
    const error: { readonly message: string } | null = this.store.writeError();
    if (error && !this.store.conflict()) this.toasts.error(error.message);
  }

  /**
   * Method takeSiteGroups
   * @method takeSiteGroups
   *
   * @description
   * Fills the empty form with the groups that the site draws from the published projects, unsaved.
   *
   * @returns {Promise<void>} Completion.
   */
  protected async takeSiteGroups(): Promise<void> {
    await this.projects.load();
    // The page left meanwhile has no form to fill, nor anything to say about it.
    if (this.lifetime.destroyed) return;
    const error: { readonly message: string } | null = this.projects.loadCallState().error;
    if (error) {
      this.toasts.error(
        $localize`:@@admin.skills.take.failed:Impossible de lire les projets publiés`,
        { description: error.message },
      );
      return;
    }
    const groups: SkillGroupDraft[] = siteSkillGroups(this.projects.projects());
    if (groups.length > 0) this.form()?.fill(groups);
    else
      this.toasts.info(
        $localize`:@@admin.skills.take.none:Aucun projet publié ne cite de technologie`,
        {
          description: $localize`:@@admin.skills.take.noneHint:Le site n’affiche pas la section pour le moment.`,
        },
      );
  }
  // #endregion
}

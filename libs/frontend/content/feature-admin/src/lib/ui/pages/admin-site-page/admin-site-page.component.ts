import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  computed,
  inject,
  signal,
  viewChild,
  viewChildren,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  Router,
  type NavigationBehaviorOptions,
  type ParamMap,
} from '@angular/router';
import {
  AdminMediaApiService,
  AdminSiteSettingsStore,
  toSiteSettingsDraft,
  type AdminMedia,
  type AdminSiteSettings,
  type AdminSiteSettingsStoreType,
  type SiteSettingsDraft,
} from '@vfortin/content-web-data-access/admin';
import {
  ConfirmDialogService,
  FormAlertsComponent,
  PAGE_HEADER_IMPORTS,
  TabsDirective,
  TabsListDirective,
  TabsTriggerDirective,
  ToastService,
  modalOpen,
} from '@vfortin/ui';
import { firstValueFrom } from 'rxjs';
import type { SiteTab } from '@internal/content-web-feature-admin/lib/models/site-tab/site-tab.type';
import type { SiteFileUpload } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/models/site-file-upload.type';
import { SiteSettingsFormComponent } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/site-settings-form.component';
import type { ServerFieldError } from '@internal/content-web-feature-admin/lib/utils/sent-field-error/sent-field-error.utils';
import { siteSettingsErrors } from '@internal/content-web-feature-admin/lib/utils/site-settings-errors/site-settings-errors.utils';
import {
  SITE_TABS,
  siteTabFromParam,
  siteTabParam,
} from '@internal/content-web-feature-admin/lib/utils/site-tab-query/site-tab-query.utils';

/**
 * Constant TAB_LABELS
 *
 * @description
 * Names of the tabs.
 *
 * @type {Readonly<Record<SiteTab, string>>}
 */
const TAB_LABELS: Readonly<Record<SiteTab, string>> = {
  home: $localize`:@@admin.site.tab.home:Accueil`,
  texts: $localize`:@@admin.site.tab.texts:Textes`,
  seo: $localize`:@@admin.site.tab.seo:Référencement`,
  cv: $localize`:@@admin.site.tab.cv:CV et disponibilité`,
};

/**
 * Component AdminSitePageComponent
 * @class AdminSitePageComponent
 *
 * @description
 * « Site » page: what the owner changes on the public site besides its content, under four tabs that share
 * one form, one save and one version. The tab is in the address (`?tab=`). A save applies to the next public
 * request (D50) and shows in the save bar; a toast reports a failure, and a stale version shows the conflict
 * alert with a reload.
 */
@Component({
  selector: 'content-admin-site-page',
  imports: [
    FormAlertsComponent,
    PAGE_HEADER_IMPORTS,
    SiteSettingsFormComponent,
    TabsDirective,
    TabsListDirective,
    TabsTriggerDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AdminSiteSettingsStore],
  host: {
    class: 'flex min-h-dvh flex-col',
    '(window:keydown.control.s)': 'shortcut($event)',
    '(window:keydown.meta.s)': 'shortcut($event)',
    '(window:beforeunload)': 'beforeUnload($event)',
  },
  templateUrl: './admin-site-page.component.html',
})
export class AdminSitePageComponent {
  // #region Properties
  /**
   * Property store
   * @readonly
   *
   * @description
   * Page-scoped settings.
   *
   * @type {AdminSiteSettingsStoreType}
   */
  protected readonly store: AdminSiteSettingsStoreType =
    inject<AdminSiteSettingsStoreType>(AdminSiteSettingsStore);

  /**
   * Property tab
   * @readonly
   *
   * @description
   * Tab shown, the one of the address.
   *
   * @type {WritableSignal<SiteTab>}
   */
  protected readonly tab: WritableSignal<SiteTab> = signal<SiteTab>('home');

  /**
   * Property values
   * @readonly
   *
   * @description
   * Form values of the stored settings, `null` before the read.
   *
   * @type {Signal<SiteSettingsDraft | null>}
   */
  protected readonly values: Signal<SiteSettingsDraft | null> = computed<SiteSettingsDraft | null>(
    (): SiteSettingsDraft | null => {
      const settings: AdminSiteSettings | null = this.store.settings();
      return settings ? toSiteSettingsDraft(settings) : null;
    },
  );

  /**
   * Property sent
   * @readonly
   *
   * @description
   * Values of the last save, which say what a refused file was.
   *
   * @type {WritableSignal<SiteSettingsDraft | null>}
   */
  private readonly sent: WritableSignal<SiteSettingsDraft | null> =
    signal<SiteSettingsDraft | null>(null);

  /**
   * Property serverErrors
   * @readonly
   *
   * @description
   * Errors of the last save, by field of the form.
   *
   * @type {Signal<readonly ServerFieldError[]>}
   */
  protected readonly serverErrors: Signal<readonly ServerFieldError[]> = computed<
    readonly ServerFieldError[]
  >((): readonly ServerFieldError[] =>
    siteSettingsErrors(
      this.store.writeError(),
      this.sent(),
      new Set<string>(
        this.store.settings()?.media.map((media: AdminMedia): string => media.id) ?? [],
      ),
    ),
  );

  /**
   * Property form
   * @readonly
   *
   * @description
   * Form once the settings are read.
   *
   * @type {Signal<SiteSettingsFormComponent | undefined>}
   */
  private readonly form: Signal<SiteSettingsFormComponent | undefined> = viewChild<
    SiteSettingsFormComponent | undefined
  >(SiteSettingsFormComponent);

  /**
   * Property tabs
   * @readonly
   *
   * @description
   * Tabs, each with whether it shows an error.
   *
   * @type {Signal<readonly { readonly id: SiteTab; readonly label: string; readonly failed: boolean }[]>}
   */
  protected readonly tabs: Signal<
    readonly { readonly id: SiteTab; readonly label: string; readonly failed: boolean }[]
  > = computed<
    readonly { readonly id: SiteTab; readonly label: string; readonly failed: boolean }[]
  >(() => {
    const failed: readonly SiteTab[] = this.form()?.failedTabs() ?? [];
    return SITE_TABS.map((id: SiteTab) => ({
      id,
      label: TAB_LABELS[id],
      failed: failed.includes(id),
    }));
  });

  /**
   * Property dirty
   * @readonly
   *
   * @description
   * Whether the form holds unsaved changes, a file being sent included.
   *
   * @type {Signal<boolean>}
   */
  protected readonly dirty: Signal<boolean> = computed<boolean>((): boolean => {
    const form: SiteSettingsFormComponent | undefined = this.form();
    return form !== undefined && (form.dirty() || form.uploading());
  });

  /**
   * Property triggers
   * @readonly
   *
   * @description
   * Tabs of the header, one of which takes the focus when the form opens it.
   *
   * @type {Signal<readonly TabsTriggerDirective[]>}
   */
  private readonly triggers: Signal<readonly TabsTriggerDirective[]> =
    viewChildren<TabsTriggerDirective>(TabsTriggerDirective);

  /**
   * Property mediaApi
   * @readonly
   *
   * @description
   * Uploads of the image and of the CVs.
   *
   * @type {AdminMediaApiService}
   */
  private readonly mediaApi: AdminMediaApiService =
    inject<AdminMediaApiService>(AdminMediaApiService);

  /**
   * Property upload
   * @readonly
   *
   * @description
   * Upload given to the form.
   *
   * @type {SiteFileUpload}
   */
  protected readonly upload: SiteFileUpload = (file: File): Promise<AdminMedia> =>
    firstValueFrom(this.mediaApi.upload(file));

  /**
   * Property route
   * @readonly
   *
   * @description
   * Route whose query names the tab.
   *
   * @type {ActivatedRoute}
   */
  private readonly route: ActivatedRoute = inject<ActivatedRoute>(ActivatedRoute);

  /**
   * Property router
   * @readonly
   *
   * @description
   * Writes the tab in the address.
   *
   * @type {Router}
   */
  private readonly router: Router = inject<Router>(Router);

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
   * Save outcome notices.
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
   * Follows the tab of the address, reads the settings and ignores the answer once the page left.
   */
  public constructor() {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed())
      .subscribe((params: ParamMap): void => this.tab.set(siteTabFromParam(params.get('tab'))));
    void this.store.load();
    inject<DestroyRef>(DestroyRef).onDestroy((): void => this.store.cancelRead());
  }
  // #endregion

  // #region Methods
  /**
   * Method canLeave
   * @method canLeave
   *
   * @description
   * Lets the router leave, after confirmation when the form holds unsaved changes (`leaveProjectEditor`). A
   * change of tab does not leave the page.
   *
   * @returns {Promise<boolean>} Whether to leave.
   */
  public async canLeave(): Promise<boolean> {
    if (this.store.writing()) return false;
    if (!this.dirty()) return true;
    const accepted: boolean = await this.confirmations.confirm({
      title: $localize`:@@admin.site.leave.title:Quitter sans enregistrer\u00a0?`,
      description: $localize`:@@admin.site.leave.description:Les modifications des quatre onglets seront perdues.`,
      confirmLabel: $localize`:@@admin.site.leave.confirm:Quitter`,
      cancelLabel: $localize`:@@admin.site.leave.cancel:Continuer la modification`,
      tone: 'danger',
    });
    return accepted && !this.store.writing();
  }

  /**
   * Method selectTab
   * @method selectTab
   *
   * @description
   * Shows a tab and keeps it in the address, replacing the history entry so that Back leaves the page
   * instead of walking the tabs. The router then goes to the top of the page, unless the form has opened the
   * tab for a field in error, that it brings into view itself.
   *
   * @param {string | null} value - Tab.
   * @param {NavigationBehaviorOptions['scroll']} [scroll='after-transition'] - Who scrolls the page.
   *
   * @returns {void}
   */
  protected selectTab(
    value: string | null,
    scroll: NavigationBehaviorOptions['scroll'] = 'after-transition',
  ): void {
    const tab: SiteTab = siteTabFromParam(value);
    if (tab === this.tab()) return;
    this.tab.set(tab);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: siteTabParam(tab) },
      queryParamsHandling: 'merge',
      replaceUrl: true,
      scroll,
    });
  }

  /**
   * Method openTab
   * @method openTab
   *
   * @description
   * Opens a tab from a control of another one: that control leaves with its panel, so the focus moves to the
   * tab.
   *
   * @param {SiteTab} tab - Tab.
   *
   * @returns {void}
   */
  protected openTab(tab: SiteTab): void {
    this.selectTab(tab);
    this.triggers()
      .find((trigger: TabsTriggerDirective): boolean => trigger.value() === tab)
      ?.focus();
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
    const form: SiteSettingsFormComponent | undefined = this.form();
    if (form?.dirty()) form.submit();
  }

  /**
   * Method reload
   * @method reload
   *
   * @description
   * Reads the settings again, clearing a conflict.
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
   * Saves the values: the save bar confirms a success and a toast reports a failure; a conflict is
   * shown by the alert instead.
   *
   * @param {SiteSettingsDraft} values - Form values.
   *
   * @returns {Promise<void>} Completion.
   */
  protected async save(values: SiteSettingsDraft): Promise<void> {
    if (this.store.writing()) return;
    this.sent.set(values);
    if (await this.store.save(values)) return;
    const error: { readonly message: string } | null = this.store.writeError();
    if (error && !this.store.conflict()) this.toasts.error(error.message);
  }
  // #endregion
}

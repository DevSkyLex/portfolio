import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  computed,
  inject,
  viewChild,
  type Signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucidePlus } from '@ng-icons/lucide';
import { type AdminFaqEntry, AdminFaqStore } from '@vfortin/content-web-data-access/admin';
import {
  ButtonDirective,
  ConfirmDialogService,
  FormAlertsComponent,
  PAGE_HEADER_IMPORTS,
  restoreFocus,
  ToastService,
  type SortableMove,
} from '@vfortin/ui';
import { FaqListDataviewComponent } from '@internal/content-web-feature-admin/lib/ui/dataviews/faq-list-dataview/faq-list-dataview.component';
import { keepRowFocus } from '@internal/content-web-feature-admin/lib/utils/keep-row-focus/keep-row-focus.utils';
import { withSiteRebuildNotice } from '@internal/content-web-feature-admin/lib/utils/site-rebuild/site-rebuild.utils';

/**
 * Component AdminFaqPageComponent
 * @class AdminFaqPageComponent
 *
 * @description
 * « FAQ » list route: loads the questions in their public order, offers « Nouvelle question » in the
 * page header (D43), stores each move of a row at once with the list version (the list shows the move
 * before the answer and restores the previous order on a refusal), deletes after a danger
 * confirmation (focus back on the row's menu button, or on the next row's once it is gone), and toasts
 * each outcome with the site update notice. A version conflict reloads the list and warns; a failed
 * load leaves an alert offering to retry. Copy is French source with English targets.
 */
@Component({
  selector: 'content-admin-faq-page',
  imports: [
    ButtonDirective,
    FaqListDataviewComponent,
    FormAlertsComponent,
    NgIcon,
    PAGE_HEADER_IMPORTS,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-auto flex-col' },
  providers: [AdminFaqStore],
  templateUrl: './admin-faq-page.component.html',
})
export class AdminFaqPageComponent {
  // #region Properties
  /**
   * Property store
   * @readonly
   *
   * @description
   * Page-scoped list state and commands.
   *
   * @type {InstanceType<typeof AdminFaqStore>}
   */
  protected readonly store: InstanceType<typeof AdminFaqStore> =
    inject<InstanceType<typeof AdminFaqStore>>(AdminFaqStore);

  /**
   * Property countNoun
   * @readonly
   *
   * @description
   * Noun read after the header count by screen readers, singular up to one in both locales.
   *
   * @type {Signal<string>}
   */
  protected readonly countNoun: Signal<string> = computed<string>((): string =>
    this.store.entries().length <= 1
      ? $localize`:@@admin.faq.one:question`
      : $localize`:@@admin.faq.many:questions`,
  );

  /**
   * Property loadFailed
   * @readonly
   *
   * @description
   * Whether the last load failed.
   *
   * @type {Signal<boolean>}
   */
  protected readonly loadFailed: Signal<boolean> = computed<boolean>(
    (): boolean => this.store.loadCallState().status === 'error',
  );

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icons of the creation link.
   */
  protected readonly icons: {
    readonly create: typeof lucidePlus;
  } = {
    create: lucidePlus,
  } as const;

  /**
   * Property dataview
   * @readonly
   *
   * @description
   * List, asked for a row's menu button to focus.
   *
   * @type {Signal<FaqListDataviewComponent | undefined>}
   */
  private readonly dataview: Signal<FaqListDataviewComponent | undefined> = viewChild<
    FaqListDataviewComponent | undefined
  >(FaqListDataviewComponent);

  /**
   * Property createLink
   * @readonly
   *
   * @description
   * Creation link, focused once the last row is deleted.
   *
   * @type {Signal<ElementRef<HTMLElement> | undefined>}
   */
  private readonly createLink: Signal<ElementRef<HTMLElement> | undefined> = viewChild<
    unknown,
    ElementRef<HTMLElement>
  >('createLink', { read: ElementRef });

  /**
   * Property host
   * @readonly
   *
   * @description
   * Host element, holding the rows.
   *
   * @type {HTMLElement}
   */
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Injector of the focus move after a deletion.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);

  /**
   * Property confirmations
   * @readonly
   *
   * @description
   * Asks before a deletion.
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
   * Outcome of each request, through the admin layout's toaster.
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
   * Loads the list.
   */
  public constructor() {
    void this.store.load();
  }
  // #endregion

  // #region Methods
  /**
   * Method reload
   * @method reload
   *
   * @description
   * Loads the list again.
   *
   * @returns {Promise<void>} Completion after the load.
   */
  private reload(): Promise<void> {
    return this.store.load();
  }

  /**
   * Method retry
   * @method retry
   *
   * @description
   * Loads the list again after a failure. The button pressed leaves with its alert: the focus goes to that of the
   * next failure, else to the first control of the list.
   *
   * @returns {Promise<void>} Completion after the load.
   */
  protected async retry(): Promise<void> {
    await this.reload();
    restoreFocus(
      this.host,
      'ui-form-alerts button, content-faq-list-dataview :is(a, button)',
      this.injector,
    );
  }

  /**
   * Method move
   * @method move
   *
   * @description
   * Stores a row move; a conflict reloads the list and warns, another failure is toasted. The refusal
   * puts the row back: after a keyboard move its grip takes the focus again, at once and after the
   * reload.
   *
   * @param {SortableMove} move - Positions before and after the move.
   *
   * @returns {Promise<void>} Completion after the request.
   */
  protected async move(move: SortableMove): Promise<void> {
    const entry: AdminFaqEntry | undefined = this.store.entries()[move.previousIndex];
    const keepFocus = (): void => {
      if (move.keyboard && entry) this.dataview()?.focusHandle(entry);
    };
    if (await this.store.move(move.previousIndex, move.currentIndex)) {
      this.toasts.success($localize`:@@admin.faq.toast.moved:Ordre enregistré.`, {
        description: withSiteRebuildNotice(),
      });
    } else if (this.store.writeCallState().status === 'error') {
      keepFocus();
      await this.reportFailure();
      keepFocus();
    }
  }

  /**
   * Method remove
   * @method remove
   *
   * @description
   * Deletes a question once confirmed.
   *
   * @param {AdminFaqEntry} entry - Question to delete.
   *
   * @returns {Promise<void>} Completion after the request.
   */
  protected async remove(entry: AdminFaqEntry): Promise<void> {
    const trigger: HTMLButtonElement | null = this.dataview()?.actionsTrigger(entry) ?? null;
    const confirmed: boolean = await this.confirmations.confirm({
      title: $localize`:@@admin.faq.confirm.delete.title:Supprimer «\u00a0${entry.question.fr}:question:\u00a0»\u00a0?`,
      description: $localize`:@@admin.faq.confirm.delete.consequence:Elle disparaîtra du site public. Cette action est définitive.`,
      confirmLabel: $localize`:@@admin.faq.action.delete:Supprimer`,
      cancelLabel: $localize`:@@admin.faq.action.cancel:Annuler`,
      tone: 'danger',
      // The menu item that opened the dialog is gone: its row's menu button takes the focus back.
      restoreFocus: trigger,
    });
    if (!confirmed) return;
    const keepFocus: () => void = keepRowFocus(
      this.host,
      trigger,
      (): HTMLElement | undefined => this.createLink()?.nativeElement,
      this.injector,
    );
    if (await this.store.remove(entry)) {
      this.toasts.success(
        $localize`:@@admin.faq.toast.deleted:«\u00a0${entry.question.fr}:question:\u00a0» supprimée.`,
        { description: withSiteRebuildNotice() },
      );
    } else {
      await this.reportFailure();
    }
    keepFocus();
  }

  /**
   * Method reportFailure
   * @method reportFailure
   *
   * @description
   * Reloads the list after a conflict and warns; toasts any other failure.
   *
   * @returns {Promise<void>} Completion after the reload.
   */
  private async reportFailure(): Promise<void> {
    if (this.store.conflict()) {
      this.toasts.warning(
        $localize`:@@admin.faq.toast.listChanged:La liste a été modifiée entre-temps\u00a0: elle a été rechargée, recommencez.`,
      );
      await this.reload();
      this.store.resetWriteState();
      return;
    }
    const error: { readonly message: string } | null = this.store.writeError();
    if (error) this.toasts.error(error.message);
  }
  // #endregion
}

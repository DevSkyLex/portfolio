import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  ElementRef,
  Injector,
  LOCALE_ID,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  type InputSignal,
  type InputSignalWithTransform,
  type OutputEmitterRef,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import {
  applyEach,
  disabled,
  form,
  FormField,
  validate,
  type FieldState,
  type FieldTree,
} from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import {
  lucideChevronDown,
  lucideCircleAlert,
  lucideGripVertical,
  lucideLayers,
  lucidePlus,
  lucideTrash2,
} from '@ng-icons/lucide';
import {
  emptySkillGroupDraft,
  SKILL_GROUP_LIMITS,
  type BilingualText,
  type SkillGroupDraft,
} from '@vfortin/content-web-data-access/admin';
import { techDefinition, TechIconComponent } from '@vfortin/content-web-ui';
import {
  ButtonDirective,
  CollapsibleContentComponent,
  CollapsibleDirective,
  CollapsibleTriggerDirective,
  ConfirmDialogService,
  EMPTY_IMPORTS,
  FieldComponent,
  FieldSetDirective,
  focusFirstError,
  KeyComponent,
  SaveBarComponent,
  SETTINGS_SECTION,
  SORTABLE_IMPORTS,
  TileDirective,
  TooltipDirective,
  type ContentLocale,
  type SortableMove,
} from '@vfortin/ui';
import { INLINE_LINK } from '@internal/content-web-feature-admin/lib/constants/inline-link.constants';
import { BilingualFieldComponent } from '@internal/content-web-feature-admin/lib/ui/components/bilingual-field/bilingual-field.component';
import { TechPickerComponent } from '@internal/content-web-feature-admin/lib/ui/components/tech-picker/tech-picker.component';
import type { SkillGroupRow } from '@internal/content-web-feature-admin/lib/ui/forms/skills-form/models/skill-group-row.interface';
import type { SkillsFormValues } from '@internal/content-web-feature-admin/lib/ui/forms/skills-form/models/skills-form-values.model';
import { bilingualText } from '@internal/content-web-feature-admin/lib/utils/bilingual-text/bilingual-text.utils';
import {
  sentFieldError,
  type FieldError,
  type ServerFieldError,
} from '@internal/content-web-feature-admin/lib/utils/sent-field-error/sent-field-error.utils';

/**
 * Constant SHOWN_TECHS
 *
 * @description
 * Logos in a folded row; a number stands for the others.
 *
 * @type {number}
 */
const SHOWN_TECHS: number = 6;

/**
 * Component SkillsFormComponent
 * @class SkillsFormComponent
 *
 * @description
 * Form of « Ce que je fais »: the groups of technologies of the home page, one folded row each, sorted by dragging or
 * with the arrow keys. A row unfolds its name, its usage and its technologies, and several may be open. Without a group
 * the site draws its own from the published projects: the empty list says it, and offers to start from them
 * (`siteGroupsRequested`, answered by `fill`).
 *
 * It emits the values; the page saves them with `If-Match` and hands back the errors of the service.
 */
@Component({
  selector: 'content-skills-form',
  imports: [
    BilingualFieldComponent,
    ButtonDirective,
    CollapsibleContentComponent,
    CollapsibleDirective,
    CollapsibleTriggerDirective,
    EMPTY_IMPORTS,
    FieldComponent,
    FieldSetDirective,
    FormField,
    KeyComponent,
    NgIcon,
    RouterLink,
    SaveBarComponent,
    SORTABLE_IMPORTS,
    TechIconComponent,
    TechPickerComponent,
    TileDirective,
    TooltipDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './skills-form.component.html',
})
export class SkillsFormComponent {
  // #region Properties
  /**
   * Property values
   * @readonly
   *
   * @description
   * Stored values; a new object resets the form.
   *
   * @type {InputSignal<SkillsFormValues>}
   */
  public readonly values: InputSignal<SkillsFormValues> = input.required<SkillsFormValues>();

  /**
   * Property pending
   * @readonly
   *
   * @description
   * Whether a save is running; the fields and the save button are disabled meanwhile.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly pending: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property reading
   * @readonly
   *
   * @description
   * Whether the groups of the site are being read, after `siteGroupsRequested`.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly reading: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property serverErrors
   * @readonly
   *
   * @description
   * Field errors of the last save, by contract path (`groups.0.usage.en`).
   *
   * @type {InputSignal<readonly ServerFieldError[]>}
   */
  public readonly serverErrors: InputSignal<readonly ServerFieldError[]> = input<
    readonly ServerFieldError[]
  >([]);

  /**
   * Property submitted
   * @readonly
   *
   * @description
   * Emits the values of a valid form.
   *
   * @type {OutputEmitterRef<SkillsFormValues>}
   */
  public readonly submitted: OutputEmitterRef<SkillsFormValues> = output<SkillsFormValues>();

  /**
   * Property siteGroupsRequested
   * @readonly
   *
   * @description
   * Emits when the owner wants to start from the groups that the site shows without any.
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly siteGroupsRequested: OutputEmitterRef<void> = output<void>();

  /**
   * Property limits
   * @readonly
   *
   * @description
   * Limits of the contract.
   *
   * @type {typeof SKILL_GROUP_LIMITS}
   */
  protected readonly limits: typeof SKILL_GROUP_LIMITS = SKILL_GROUP_LIMITS;

  /**
   * Property settings
   * @readonly
   *
   * @description
   * Section layout classes.
   *
   * @type {typeof SETTINGS_SECTION}
   */
  protected readonly settings: typeof SETTINGS_SECTION = SETTINGS_SECTION;

  /**
   * Property link
   * @readonly
   *
   * @description
   * Classes of a link to another page of the administration, inside a sentence.
   *
   * @type {string}
   */
  protected readonly link: string = INLINE_LINK;

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icons of the rows, of the buttons and of the empty list.
   */
  protected readonly icons: {
    readonly add: typeof lucidePlus;
    readonly alert: typeof lucideCircleAlert;
    readonly grip: typeof lucideGripVertical;
    readonly groups: typeof lucideLayers;
    readonly remove: typeof lucideTrash2;
    readonly unfold: typeof lucideChevronDown;
  } = {
    add: lucidePlus,
    alert: lucideCircleAlert,
    grip: lucideGripVertical,
    groups: lucideLayers,
    remove: lucideTrash2,
    unfold: lucideChevronDown,
  } as const;

  /**
   * Property model
   * @readonly
   *
   * @description
   * Edited values.
   *
   * @type {WritableSignal<SkillsFormValues>}
   */
  private readonly model: WritableSignal<SkillsFormValues> = signal<SkillsFormValues>({
    groups: [],
  });

  /**
   * Property sentValues
   * @readonly
   *
   * @description
   * Values of the last save, to know whether an error of the service still concerns a field.
   *
   * @type {WritableSignal<SkillsFormValues | null>}
   */
  private readonly sentValues: WritableSignal<SkillsFormValues | null> =
    signal<SkillsFormValues | null>(null);

  /**
   * Property skillsForm
   * @readonly
   *
   * @description
   * Signal Forms tree: each group needs its name and its usage in both languages, and a technology.
   *
   * @type {FieldTree<SkillsFormValues>}
   */
  protected readonly skillsForm: FieldTree<SkillsFormValues> = form(this.model, (path) => {
    const serverError: (keys: readonly (string | number)[], value: unknown) => FieldError | null = (
      keys: readonly (string | number)[],
      value: unknown,
    ): FieldError | null => sentFieldError(keys, value, this.sentValues(), this.serverErrors());
    applyEach(path.groups, (group) => {
      bilingualText(group.domain, { limit: this.limits.domain, required: true, serverError });
      bilingualText(group.usage, { limit: this.limits.usage, required: true, serverError });
      validate(group.techs, ({ value, pathKeys }): FieldError | null =>
        value().length === 0
          ? {
              kind: 'required',
              message: $localize`:@@admin.skills.group.techs.required:Ajoutez au moins une technologie.`,
            }
          : serverError(pathKeys(), value()),
      );
      // A control of its own does not read the disabled fieldset around it.
      disabled(group.techs, (): boolean => this.pending());
    });
  });

  /**
   * Property dirty
   * @readonly
   *
   * @description
   * Whether the form holds unsaved changes.
   *
   * @type {Signal<boolean>}
   */
  public readonly dirty: Signal<boolean> = computed<boolean>((): boolean =>
    this.skillsForm().dirty(),
  );

  /**
   * Property keys
   * @readonly
   *
   * @description
   * Key of each group, in their order. A new group has no identifier: its row, its fields and their focus need another
   * name that stays the same when the group moves and when it is saved.
   *
   * @type {WritableSignal<readonly number[]>}
   */
  private readonly keys: WritableSignal<readonly number[]> = signal<readonly number[]>([]);

  /**
   * Property lastKey
   *
   * @description
   * Last key given.
   *
   * @type {number}
   */
  private lastKey: number = 0;

  /**
   * Property opened
   * @readonly
   *
   * @description
   * Keys of the unfolded rows.
   *
   * @type {WritableSignal<ReadonlySet<number>>}
   */
  protected readonly opened: WritableSignal<ReadonlySet<number>> = signal<ReadonlySet<number>>(
    new Set<number>(),
  );

  /**
   * Property still
   * @readonly
   *
   * @description
   * Unfolds the rows without motion while an error takes the focus: a field cannot have it, nor be scrolled to, before
   * its row is open.
   *
   * @type {WritableSignal<boolean>}
   */
  protected readonly still: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property notice
   * @readonly
   *
   * @description
   * Last change of the list, said to a screen reader.
   *
   * @type {WritableSignal<string>}
   */
  protected readonly notice: WritableSignal<string> = signal<string>('');

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Language of the administration, which names the rows.
   *
   * @type {ContentLocale}
   */
  private readonly locale: ContentLocale = inject<string>(LOCALE_ID).startsWith('en') ? 'en' : 'fr';

  /**
   * Property rows
   * @readonly
   *
   * @description
   * Folded row of each group.
   *
   * @type {Signal<readonly SkillGroupRow[]>}
   */
  protected readonly rows: Signal<readonly SkillGroupRow[]> = computed<readonly SkillGroupRow[]>(
    (): readonly SkillGroupRow[] => {
      const keys: readonly number[] = this.keys();
      return this.model().groups.map(
        ({ id, domain, usage, techs }: SkillGroupDraft, index: number): SkillGroupRow => ({
          key: keys[index] ?? index,
          name:
            this.shownText(domain) ||
            (id === ''
              ? $localize`:@@admin.skills.group.new:Nouveau groupe`
              : $localize`:@@admin.skills.group.unnamed:Groupe sans nom`),
          usage: this.shownText(usage),
          techs: techs.slice(0, SHOWN_TECHS),
          more: Math.max(0, techs.length - SHOWN_TECHS),
          techNames: techs.map((key: string): string => techDefinition(key).label).join(', '),
        }),
      );
    },
  );

  /**
   * Property full
   * @readonly
   *
   * @description
   * Whether the list holds all the groups it can.
   *
   * @type {Signal<boolean>}
   */
  protected readonly full: Signal<boolean> = computed<boolean>(
    (): boolean => this.model().groups.length >= this.limits.groups,
  );

  /**
   * Property host
   * @readonly
   *
   * @description
   * Element of the form, searched for its first error.
   *
   * @type {HTMLElement}
   */
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property document
   * @readonly
   *
   * @description
   * Document of the elements that take the focus.
   *
   * @type {Document}
   */
  private readonly document: Document = inject<Document>(DOCUMENT);

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Injector of the focus moved after a render.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);

  /**
   * Property confirmations
   * @readonly
   *
   * @description
   * Confirmation dialog of the changes given up.
   *
   * @type {ConfirmDialogService}
   */
  private readonly confirmations: ConfirmDialogService =
    inject<ConfirmDialogService>(ConfirmDialogService);
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Resets the form to every new input value, and shows the fields that the service refused.
   */
  public constructor() {
    effect((): void => {
      const values: SkillsFormValues = this.values();
      untracked((): void => {
        this.restore(values);
        this.sentValues.set(null);
      });
    });
    effect((): void => {
      if (this.serverErrors().length > 0) untracked((): void => this.revealErrors());
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method submit
   * @method submit
   *
   * @description
   * Emits the values when they are valid; otherwise opens the rows in error and focuses the first field to correct.
   *
   * @returns {void}
   */
  public submit(): void {
    if (this.pending()) return;
    if (this.skillsForm().invalid()) {
      this.revealErrors();
      return;
    }
    this.sentValues.set(structuredClone(this.model()));
    this.submitted.emit(structuredClone(this.model()));
  }

  /**
   * Method fill
   * @method fill
   *
   * @description
   * Fills the empty list with groups to save, and focuses the first one. A group added in the meantime wins.
   *
   * @param {readonly SkillGroupDraft[]} groups - Groups of the site.
   *
   * @returns {void}
   */
  public fill(groups: readonly SkillGroupDraft[]): void {
    if (this.pending() || groups.length === 0 || this.model().groups.length > 0) return;
    const keys: readonly number[] = groups.map((): number => ++this.lastKey);
    this.change(structuredClone([...groups]), keys);
    this.notice.set(
      $localize`:@@admin.skills.notice.filled:Groupes du site repris, à enregistrer.`,
    );
    this.focusLater(this.rowId(keys[0]), 'toggle');
  }

  /**
   * Method onSubmit
   * @method onSubmit
   *
   * @description
   * Submits on Enter or with the save button, without the navigation of the browser.
   *
   * @param {Event} event - Submit event.
   *
   * @returns {void}
   */
  protected onSubmit(event: Event): void {
    event.preventDefault();
    this.submit();
  }

  /**
   * Method requestSiteGroups
   * @method requestSiteGroups
   *
   * @description
   * Asks for the groups of the site, once at a time.
   *
   * @returns {void}
   */
  protected requestSiteGroups(): void {
    if (!this.pending() && !this.reading()) this.siteGroupsRequested.emit();
  }

  /**
   * Method add
   * @method add
   *
   * @description
   * Adds an empty group at the end, unfolded, its French name focused.
   *
   * @returns {void}
   */
  protected add(): void {
    if (this.pending() || this.full()) return;
    const key: number = ++this.lastKey;
    this.toggle(key, true);
    this.change([...this.model().groups, emptySkillGroupDraft()], [...this.keys(), key]);
    this.focusLater(this.rowId(key), 'domain-fr');
  }

  /**
   * Method remove
   * @method remove
   *
   * @description
   * Takes a group away, until the save or the discard. The focus goes to the row that takes its place, to the last one
   * at the end, or to « Ajouter un groupe » once the list is empty.
   *
   * @param {number} index - Place of the group.
   *
   * @returns {void}
   */
  protected remove(index: number): void {
    if (this.pending()) return;
    const name: string = this.rows()[index]?.name ?? '';
    const kept: (item: unknown, at: number) => boolean = (_item: unknown, at: number): boolean =>
      at !== index;
    this.change(this.model().groups.filter(kept), this.keys().filter(kept));
    this.notice.set(
      $localize`:@@admin.skills.notice.removed:Groupe «\u00a0${name}:name:\u00a0» supprimé.`,
    );
    const next: number | undefined = this.keys()[Math.min(index, this.keys().length - 1)];
    if (next === undefined) this.focusLater('edit-skills', 'add');
    else this.focusLater(this.rowId(next), 'toggle');
  }

  /**
   * Method reorder
   * @method reorder
   *
   * @description
   * Applies a move of the sortable list; after a keyboard move the grip keeps the focus.
   *
   * @param {SortableMove} move - Places before and after.
   *
   * @returns {void}
   */
  protected reorder({ previousIndex, currentIndex, keyboard }: SortableMove): void {
    const moved: <T>(items: readonly T[]) => T[] = <T>(items: readonly T[]): T[] => {
      const next: T[] = [...items];
      next.splice(currentIndex, 0, ...next.splice(previousIndex, 1));
      return next;
    };
    this.change(moved(this.model().groups), moved(this.keys()));
    if (keyboard) this.focusLater(this.rowId(this.keys()[currentIndex]), 'handle');
  }

  /**
   * Method toggle
   * @method toggle
   *
   * @description
   * Folds or unfolds a row.
   *
   * @param {number} key - Key of the group.
   * @param {boolean} open - Whether its fields show.
   *
   * @returns {void}
   */
  protected toggle(key: number, open: boolean): void {
    this.opened.update((opened: ReadonlySet<number>): ReadonlySet<number> => {
      const next: Set<number> = new Set<number>(opened);
      if (open) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  /**
   * Method discard
   * @method discard
   *
   * @description
   * Restores the stored groups once confirmed; the save bar then leaves and hands its focus to the form.
   *
   * @returns {Promise<void>} Completion after the dialog.
   */
  protected async discard(): Promise<void> {
    if (this.pending() || !this.dirty()) return;
    const accepted: boolean = await this.confirmations.confirm({
      title: $localize`:@@admin.skills.discard.title:Abandonner les modifications\u00a0?`,
      description: $localize`:@@admin.skills.discard.description:Les modifications des groupes seront perdues.`,
      confirmLabel: $localize`:@@admin.skills.discard.confirm:Abandonner`,
      cancelLabel: $localize`:@@admin.skills.keepEditing:Continuer la modification`,
      tone: 'danger',
    });
    if (accepted && !this.pending()) this.restore(this.values());
  }

  /**
   * Method rowId
   * @method rowId
   *
   * @description
   * Stem of the ids of a row.
   *
   * @param {number | undefined} key - Key of the group.
   *
   * @returns {string} The stem.
   */
  protected rowId(key: number | undefined): string {
    return `edit-skills-${key ?? 0}`;
  }

  /**
   * Method moveLabel
   * @method moveLabel
   *
   * @description
   * Accessible name of a grip.
   *
   * @param {string} name - Name of the group.
   *
   * @returns {string} The name.
   */
  protected moveLabel(name: string): string {
    return $localize`:@@admin.skills.group.move:Déplacer «\u00a0${name}:name:\u00a0»`;
  }

  /**
   * Method removeLabel
   * @method removeLabel
   *
   * @description
   * Accessible name of the button that takes a group away.
   *
   * @param {string} name - Name of the group.
   *
   * @returns {string} The name.
   */
  protected removeLabel(name: string): string {
    return $localize`:@@admin.skills.group.removeNamed:Supprimer le groupe «\u00a0${name}:name:\u00a0»`;
  }

  /**
   * Method error
   * @method error
   *
   * @description
   * Message to show under a field: once visited, or once the form shows every error.
   *
   * @param {FieldState<unknown, string | number>} state - State of the field.
   *
   * @returns {string | null} The message.
   */
  protected error(state: FieldState<unknown, string | number>): string | null {
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  /**
   * Method failed
   * @method failed
   *
   * @description
   * Whether a field of a group shows an error, which its folded row must say.
   *
   * @param {FieldTree<SkillGroupDraft, number>} group - Group of the form.
   *
   * @returns {boolean} Whether there is one.
   */
  protected failed(group: FieldTree<SkillGroupDraft, number>): boolean {
    const states: readonly FieldState<unknown, string | number>[] = [
      group.domain.fr(),
      group.domain.en(),
      group.usage.fr(),
      group.usage.en(),
      group.techs(),
    ];
    return states.some(
      (state: FieldState<unknown, string | number>): boolean => this.error(state) !== null,
    );
  }

  /**
   * Method shownText
   * @method shownText
   *
   * @description
   * A text in the language of the administration, else in the other one.
   *
   * @param {BilingualText} text - Text in both languages.
   *
   * @returns {string} The text, empty when neither is written.
   */
  private shownText(text: BilingualText): string {
    return text[this.locale].trim() || text[this.locale === 'fr' ? 'en' : 'fr'].trim();
  }

  /**
   * Method change
   * @method change
   *
   * @description
   * Applies a change of the list made by the owner.
   *
   * @param {SkillGroupDraft[]} groups - Groups in their new order.
   * @param {readonly number[]} keys - Their keys, in the same order.
   *
   * @returns {void}
   */
  private change(groups: SkillGroupDraft[], keys: readonly number[]): void {
    this.keys.set(keys);
    this.model.set({ groups });
    this.skillsForm().markAsDirty();
  }

  /**
   * Method restore
   * @method restore
   *
   * @description
   * Resets the form to stored values. A group keeps its key, so that the row being edited stays open under a save: it is
   * found by its identifier, or by its place when it had none.
   *
   * @param {SkillsFormValues} values - Stored values.
   *
   * @returns {void}
   */
  private restore(values: SkillsFormValues): void {
    const before: readonly SkillGroupDraft[] = this.model().groups;
    const keys: readonly number[] = this.keys();
    this.keys.set(
      values.groups.map(({ id }: SkillGroupDraft, index: number): number => {
        const known: number = before.findIndex(
          (group: SkillGroupDraft): boolean => group.id === id,
        );
        const place: number = known === -1 && before[index]?.id === '' ? index : known;
        return keys[place] ?? ++this.lastKey;
      }),
    );
    this.skillsForm().reset(structuredClone(values));
    this.notice.set('');
  }

  /**
   * Method revealErrors
   * @method revealErrors
   *
   * @description
   * Shows every error, opens the rows that hold one and focuses the first field to correct.
   *
   * @returns {void}
   */
  private revealErrors(): void {
    this.skillsForm().markAsTouched();
    this.still.set(true);
    this.keys().forEach((key: number, index: number): void => {
      if (this.skillsForm.groups[index]?.().invalid()) this.toggle(key, true);
    });
    focusFirstError(this.host, this.injector);
    afterNextRender({ read: (): void => this.still.set(false) }, { injector: this.injector });
  }

  /**
   * Method focusLater
   * @method focusLater
   *
   * @description
   * Focuses an element of a row once the list is rendered, the row in view as far as the window allows.
   *
   * @param {string} row - Id of the row, or the stem of the ids outside of the list.
   * @param {string} part - Part that takes the focus.
   *
   * @returns {void}
   */
  private focusLater(row: string, part: string): void {
    afterNextRender(
      {
        read: (): void => {
          this.document.getElementById(row)?.scrollIntoView({ block: 'nearest' });
          this.document.getElementById(`${row}-${part}`)?.focus();
        },
      },
      { injector: this.injector },
    );
  }
  // #endregion
}

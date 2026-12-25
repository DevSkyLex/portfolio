import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  Injector,
  LOCALE_ID,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  output,
  type InputSignal,
  type InputSignalWithTransform,
  type OutputEmitterRef,
  type Signal,
} from '@angular/core';
import { FormField, type FieldTree } from '@angular/forms/signals';
import { NgIcon } from '@ng-icons/core';
import { lucideGripVertical } from '@ng-icons/lucide';
import type {
  BilingualText,
  SiteSectionDraft,
  SiteSectionKey,
} from '@vfortin/content-web-data-access/admin';
import {
  ButtonDirective,
  ITEM_IMPORTS,
  SORTABLE_IMPORTS,
  SwitchDirective,
  TooltipDirective,
  type ContentLocale,
  type SortableMove,
} from '@vfortin/ui';
import { SITE_SECTION_DEFAULTS } from '@internal/content-web-feature-admin/lib/constants/site-section-defaults.constants';
import type { SiteSectionTexts } from '@internal/content-web-feature-admin/lib/models/site-section-texts/site-section-texts.interface';
import { FoldRowComponent } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/components/fold-row/fold-row.component';
import { SectionFieldsComponent } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/components/section-fields/section-fields.component';
import type { SectionRow } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/components/section-rows/models/section-row.interface';
import {
  foldedRows,
  type FoldedRows,
} from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/utils/folded-rows/folded-rows.utils';
import { showsTextError } from '@internal/content-web-feature-admin/lib/utils/text-errors/text-errors.utils';

/**
 * Type SectionFields
 * @type SectionFields
 *
 * @description
 * Fields of one section in the form.
 */
type SectionFields = FieldTree<SiteSectionDraft, string | number, 'writable'>;

/**
 * Component SectionRowsComponent
 * @class SectionRowsComponent
 *
 * @description
 * Sections of the home page in their order: each row moves, hides its section and unfolds its texts. The
 * contact is the last row, that the site always shows and that does not move.
 */
@Component({
  selector: 'content-section-rows',
  imports: [
    ButtonDirective,
    FoldRowComponent,
    FormField,
    ITEM_IMPORTS,
    NgIcon,
    SectionFieldsComponent,
    SORTABLE_IMPORTS,
    SwitchDirective,
    TooltipDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0', 'data-slot': 'section-rows' },
  templateUrl: './section-rows.component.html',
})
export class SectionRowsComponent {
  // #region Properties
  /**
   * Property sections
   * @readonly
   *
   * @description
   * Sections in the form, the contact last.
   *
   * @type {InputSignal<FieldTree<SiteSectionDraft[], string | number, 'writable'>>}
   */
  public readonly sections: InputSignal<
    FieldTree<SiteSectionDraft[], string | number, 'writable'>
  > = input.required<FieldTree<SiteSectionDraft[], string | number, 'writable'>>();

  /**
   * Property today
   * @readonly
   *
   * @description
   * Text that ends a current experience, in the row of « Parcours ».
   *
   * @type {InputSignal<FieldTree<BilingualText, string | number, 'writable'>>}
   */
  public readonly today: InputSignal<FieldTree<BilingualText, string | number, 'writable'>> =
    input.required<FieldTree<BilingualText, string | number, 'writable'>>();

  /**
   * Property pending
   * @readonly
   *
   * @description
   * Whether a save is running.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly pending: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property contactRequested
   * @readonly
   *
   * @description
   * Asks for the texts of the contact form.
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly contactRequested: OutputEmitterRef<void> = output<void>();

  /**
   * Property document
   * @readonly
   *
   * @description
   * Document of the grip that takes the focus back after a move.
   *
   * @type {Document}
   */
  private readonly document: Document = inject<Document>(DOCUMENT);

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Injector of what waits for a render.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Language of the administration, in which the rows name the sections.
   *
   * @type {ContentLocale}
   */
  private readonly locale: ContentLocale = inject<string>(LOCALE_ID).startsWith('en') ? 'en' : 'fr';

  /**
   * Property rows
   * @readonly
   *
   * @description
   * Open rows.
   *
   * @type {FoldedRows<SiteSectionKey>}
   */
  protected readonly rows: FoldedRows<SiteSectionKey> = foldedRows<SiteSectionKey>(this.injector);

  /**
   * Property all
   * @readonly
   *
   * @description
   * Every row, in the order of the page.
   *
   * @type {Signal<readonly SectionRow[]>}
   */
  private readonly all: Signal<readonly SectionRow[]> = computed<readonly SectionRow[]>(
    (): readonly SectionRow[] =>
      this.sections()()
        .value()
        .flatMap((section: SiteSectionDraft, index: number): SectionRow[] => {
          const fields: SectionFields | undefined = this.sections()[index];
          return fields ? [this.row(section, fields, index)] : [];
        }),
  );

  /**
   * Property movable
   * @readonly
   *
   * @description
   * Rows that the owner sorts.
   *
   * @type {Signal<readonly SectionRow[]>}
   */
  protected readonly movable: Signal<readonly SectionRow[]> = computed<readonly SectionRow[]>(
    (): readonly SectionRow[] =>
      this.all().filter((row: SectionRow): boolean => row.key !== 'contact'),
  );

  /**
   * Property contact
   * @readonly
   *
   * @description
   * Row of the contact.
   *
   * @type {Signal<SectionRow | null>}
   */
  protected readonly contact: Signal<SectionRow | null> = computed<SectionRow | null>(
    (): SectionRow | null =>
      this.all().find((row: SectionRow): boolean => row.key === 'contact') ?? null,
  );

  /**
   * Property failed
   * @readonly
   *
   * @description
   * Whether a row shows an error, open or not.
   *
   * @type {Signal<boolean>}
   */
  public readonly failed: Signal<boolean> = computed<boolean>((): boolean =>
    this.all().some((row: SectionRow): boolean => row.failed),
  );

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Grip of the rows.
   */
  protected readonly icons: { readonly grip: typeof lucideGripVertical } = {
    grip: lucideGripVertical,
  } as const;
  // #endregion

  // #region Methods
  /**
   * Method reveal
   * @method reveal
   *
   * @description
   * Opens the rows that hold an error.
   *
   * @returns {void}
   */
  public reveal(): void {
    this.rows.reveal(
      this.all().flatMap((row: SectionRow): SiteSectionKey[] => (row.failed ? [row.key] : [])),
    );
  }

  /**
   * Method reorder
   * @method reorder
   *
   * @description
   * Moves a section, the state of its fields with it. The browser drops the focus of a row it moves: a move
   * from the keyboard gives it back to the grip.
   *
   * @param {SortableMove} move - Positions before and after.
   *
   * @returns {void}
   */
  protected reorder(move: SortableMove): void {
    if (this.pending()) return;
    const next: SiteSectionDraft[] = [...this.sections()().value()];
    const [moved]: SiteSectionDraft[] = next.splice(move.previousIndex, 1);
    if (!moved) return;
    next.splice(move.currentIndex, 0, moved);
    this.sections()().value.set(next);
    this.sections()().markAsDirty();
    if (!move.keyboard) return;
    const handle: string = `${this.rowId(moved.key)}-handle`;
    afterNextRender(
      { write: (): void => this.document.getElementById(handle)?.focus() },
      { injector: this.injector },
    );
  }

  /**
   * Method moveLabel
   * @method moveLabel
   *
   * @description
   * Accessible name of a grip.
   *
   * @param {string} name - Name of the section.
   *
   * @returns {string} Label.
   */
  protected moveLabel(name: string): string {
    return $localize`:@@admin.site.section.move:Déplacer «\u00a0${name}:name:\u00a0»`;
  }

  /**
   * Method visibleLabel
   * @method visibleLabel
   *
   * @description
   * Accessible name of a switch.
   *
   * @param {string} name - Name of the section.
   *
   * @returns {string} Label.
   */
  protected visibleLabel(name: string): string {
    return $localize`:@@admin.site.section.visibleNamed:Afficher sur l’accueil\u00a0: ${name}:name:`;
  }

  /**
   * Method row
   * @method row
   *
   * @description
   * What the row of a section shows.
   *
   * @param {SiteSectionDraft} section - Section.
   * @param {SectionFields} fields - Its fields.
   * @param {number} index - Its position.
   *
   * @returns {SectionRow} Row.
   */
  private row(section: SiteSectionDraft, fields: SectionFields, index: number): SectionRow {
    const site: SiteSectionTexts = SITE_SECTION_DEFAULTS[section.key];
    const name: string = section.title[this.locale].trim() || site.title[this.locale];
    return {
      key: section.key,
      id: this.rowId(section.key),
      index,
      fields,
      name,
      summary: this.summary(
        section,
        name,
        section.menu[this.locale].trim() || site.menu[this.locale],
      ),
      visible: section.visible,
      failed: this.shows(section.key, fields),
    };
  }

  /**
   * Method summary
   * @method summary
   *
   * @description
   * Line under the name.
   *
   * @param {SiteSectionDraft} section - Section.
   * @param {string} name - Its title.
   * @param {string} menu - Its short name.
   *
   * @returns {string | null} Line, none for a visible section that has one name.
   */
  private summary(section: SiteSectionDraft, name: string, menu: string): string | null {
    if (section.key === 'contact')
      return $localize`:@@admin.site.section.last:Toujours affichée, en dernier`;
    if (!section.visible) return $localize`:@@admin.site.section.hidden:Masquée`;
    if (menu === name) return null;
    return section.key === 'faq'
      ? $localize`:@@admin.site.section.footerNamed:Pied de page\u00a0: ${menu}:name:`
      : $localize`:@@admin.site.section.menuNamed:Menu\u00a0: ${menu}:name:`;
  }

  /**
   * Method shows
   * @method shows
   *
   * @description
   * Whether a text of a section shows an error.
   *
   * @param {SiteSectionKey} key - Section.
   * @param {SectionFields} fields - Its fields.
   *
   * @returns {boolean} Whether one does.
   */
  private shows(key: SiteSectionKey, fields: SectionFields): boolean {
    return [
      fields.title,
      fields.menu,
      fields.intro,
      fields.link,
      ...(key === 'journey' ? [this.today()] : []),
    ].some((texts: FieldTree<BilingualText, string | number, 'writable'>): boolean =>
      showsTextError(texts),
    );
  }

  /**
   * Method rowId
   * @method rowId
   *
   * @description
   * Stem of the ids of a row.
   *
   * @param {SiteSectionKey} key - Section.
   *
   * @returns {string} Id.
   */
  private rowId(key: SiteSectionKey): string {
    return `edit-site-section-${key}`;
  }
  // #endregion
}

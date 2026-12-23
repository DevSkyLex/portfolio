import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  ElementRef,
  Injector,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
  type InputSignal,
  type InputSignalWithTransform,
  type ModelSignal,
  type OutputEmitterRef,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { FormField, type FieldTree } from '@angular/forms/signals';
import { NgIcon } from '@ng-icons/core';
import { lucideImage } from '@ng-icons/lucide';
import { ADMIN_MEDIA_LIMITS } from '@vfortin/content-web-data-access/admin';
import {
  ButtonDirective,
  EMPTY_IMPORTS,
  FieldComponent,
  FieldErrorDirective,
  InputDirective,
} from '@vfortin/ui';
import type { ContentLocale } from '@internal/content-web-feature-admin/lib/models/content-locale/content-locale.type';
import type { LocaleFieldState } from '@internal/content-web-feature-admin/lib/models/locale-field-state/locale-field-state.type';
import { LocaleSwitchComponent } from '@internal/content-web-feature-admin/lib/ui/components/locale-switch/locale-switch.component';
import type { BilingualText } from '@internal/content-web-feature-admin/lib/ui/forms/project-form/models/bilingual-text.interface';
import { localizedFieldName } from '@internal/content-web-feature-admin/lib/utils/localized-field-name/localized-field-name.utils';

/**
 * Component ProjectImageSlotComponent
 * @class ProjectImageSlotComponent
 *
 * @description
 * One picture of the project cover (the cover itself or its phone capture) in the project form: the
 * picture with « Remplacer » and « Retirer » and its alternative text with the language toggle, or,
 * without picture, one dashed drop zone that is also the button of the file picker. The form owns the
 * values, the upload and the errors; this component only shows them and reports the owner's actions.
 * The focus follows the button that a new or removed picture replaces.
 */
@Component({
  selector: 'content-project-image-slot',
  imports: [
    ButtonDirective,
    EMPTY_IMPORTS,
    FieldComponent,
    FieldErrorDirective,
    FormField,
    InputDirective,
    LocaleSwitchComponent,
    NgIcon,
  ],
  templateUrl: './project-image-slot.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-3' },
})
export class ProjectImageSlotComponent {
  // #region Properties
  /**
   * Property name
   * @readonly
   *
   * @description
   * Name of the slot (`cover`, `phone`), stem of its element ids: the parent titles it with
   * `edit-<name>-label`.
   *
   * @type {InputSignal<string>}
   */
  public readonly name: InputSignal<string> = input.required<string>();

  /**
   * Property media
   * @readonly
   *
   * @description
   * Media of the picture, empty without picture.
   *
   * @type {InputSignal<string>}
   */
  public readonly media: InputSignal<string> = input.required<string>();

  /**
   * Property src
   * @readonly
   *
   * @description
   * URL of the picture, `null` when its media is unknown to the page.
   *
   * @type {InputSignal<string | null>}
   */
  public readonly src: InputSignal<string | null> = input.required<string | null>();

  /**
   * Property alt
   * @readonly
   *
   * @description
   * Alternative texts of the picture, fields of the project form.
   *
   * @type {InputSignal<FieldTree<BilingualText, string | number, 'writable'>>}
   */
  public readonly alt: InputSignal<FieldTree<BilingualText, string | number, 'writable'>> =
    input.required<FieldTree<BilingualText, string | number, 'writable'>>();

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Language the alternative text shows.
   *
   * @type {ModelSignal<ContentLocale>}
   */
  public readonly locale: ModelSignal<ContentLocale> = model.required<ContentLocale>();

  /**
   * Property states
   * @readonly
   *
   * @description
   * State of each language of the alternative text.
   *
   * @type {InputSignal<Readonly<Record<ContentLocale, LocaleFieldState>>>}
   */
  public readonly states: InputSignal<Readonly<Record<ContentLocale, LocaleFieldState>>> =
    input.required<Readonly<Record<ContentLocale, LocaleFieldState>>>();

  /**
   * Property mediaError
   * @readonly
   *
   * @description
   * Visible error of the picture, if any.
   *
   * @type {InputSignal<string | null>}
   */
  public readonly mediaError: InputSignal<string | null> = input<string | null>(null);

  /**
   * Property altError
   * @readonly
   *
   * @description
   * Visible error of the alternative text in the shown language, if any.
   *
   * @type {InputSignal<string | null>}
   */
  public readonly altError: InputSignal<string | null> = input<string | null>(null);

  /**
   * Property complete
   * @readonly
   *
   * @description
   * Whether the project is published, which makes the alternative text required.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly complete: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property uploadable
   * @readonly
   *
   * @description
   * Whether the page supplied an upload.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly uploadable: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property uploading
   * @readonly
   *
   * @description
   * Whether a picture of this slot is being uploaded.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly uploading: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property portrait
   * @readonly
   *
   * @description
   * Whether the picture is a portrait capture, shown whole instead of cropped to 16:9.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly portrait: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property picked
   * @readonly
   *
   * @description
   * File chosen by the owner; the form checks and uploads it, since it outlives the panel or sheet
   * holding this slot.
   *
   * @type {OutputEmitterRef<File>}
   */
  public readonly picked: OutputEmitterRef<File> = output<File>();

  /**
   * Property removed
   * @readonly
   *
   * @description
   * Request to remove the picture and its alternative texts.
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly removed: OutputEmitterRef<void> = output<void>();

  /**
   * Property accept
   * @readonly
   *
   * @description
   * Types offered by the file picker, from the upload limits.
   *
   * @type {string}
   */
  protected readonly accept: string = ADMIN_MEDIA_LIMITS.types.join(',');

  /**
   * Property altLabel
   * @readonly
   *
   * @description
   * Label of the alternative text, shared by the field and its language toggle.
   *
   * @type {string}
   */
  protected readonly altLabel: string = $localize`:@@admin.project.form.coverAlt:Texte alternatif`;

  /**
   * Property altName
   * @readonly
   *
   * @description
   * Accessible name of the alternative text in the shown language.
   *
   * @type {Signal<string>}
   */
  protected readonly altName: Signal<string> = computed<string>((): string =>
    localizedFieldName(this.altLabel, this.locale()),
  );

  /**
   * Property imageClasses
   * @readonly
   *
   * @description
   * Classes of the picture: a 16:9 crop, or the whole portrait capture within a bounded height.
   *
   * @type {Signal<string>}
   */
  protected readonly imageClasses: Signal<string> = computed<string>((): string =>
    this.portrait()
      ? 'max-h-72 max-w-full self-start rounded-lg border border-border bg-surface-sunk object-contain'
      : 'aspect-video w-full rounded-lg border border-border bg-surface-sunk object-cover',
  );

  /**
   * Property dragging
   * @readonly
   *
   * @description
   * Whether a file is held over the drop zone.
   *
   * @type {WritableSignal<boolean>}
   */
  protected readonly dragging: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icon of the drop zone.
   */
  protected readonly icons: { readonly choose: typeof lucideImage } = {
    choose: lucideImage,
  } as const;

  /**
   * Property choice
   * @readonly
   *
   * @description
   * Button that opens the file picker: the drop zone, or « Remplacer » beside a picture.
   *
   * @type {Signal<ElementRef<HTMLButtonElement> | undefined>}
   */
  private readonly choice: Signal<ElementRef<HTMLButtonElement> | undefined> =
    viewChild<ElementRef<HTMLButtonElement>>('choice');

  /**
   * Property host
   * @readonly
   *
   * @description
   * Host element, tested for the focus.
   *
   * @type {HTMLElement}
   */
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property document
   * @readonly
   *
   * @description
   * Document whose active element is read.
   *
   * @type {Document}
   */
  private readonly document: Document = inject<Document>(DOCUMENT);

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Injector of the focus return, once the buttons are replaced.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Keeps the focus in the slot when the picture arrives or leaves. The effect runs before the template
   * replaces the buttons, so the focused one is still in place.
   */
  public constructor() {
    effect((): void => {
      this.media();
      untracked((): void => this.keepFocus());
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method choose
   * @method choose
   *
   * @description
   * Opens the file picker, unless a picture is being sent: the button stays focusable meanwhile.
   *
   * @param {HTMLInputElement} picker - File input.
   */
  protected choose(picker: HTMLInputElement): void {
    if (!this.uploading()) picker.click();
  }

  /**
   * Method pick
   * @method pick
   *
   * @description
   * Reports the chosen file and clears the picker, so that the same file can be chosen again.
   *
   * @param {HTMLInputElement} picker - File input.
   */
  protected pick(picker: HTMLInputElement): void {
    const file: File | undefined = picker.files?.[0];
    picker.value = '';
    if (file) this.picked.emit(file);
  }

  /**
   * Method allowDrop
   * @method allowDrop
   *
   * @description
   * Accepts a dragged file over the drop zone, or refuses it while another one is being sent; either
   * way the browser does not open it.
   *
   * @param {DragEvent} event - Drag entering or moving over the zone.
   */
  protected allowDrop(event: DragEvent): void {
    const transfer: DataTransfer | null = event.dataTransfer;
    if (!transfer?.types.includes('Files')) return;
    event.preventDefault();
    if (this.uploading()) transfer.dropEffect = 'none';
    else this.dragging.set(true);
  }

  /**
   * Method drop
   * @method drop
   *
   * @description
   * Reports the first dropped file, none while another one is being sent; the form checks its type and
   * size like a chosen one.
   *
   * @param {DragEvent} event - Drop on the zone.
   */
  protected drop(event: DragEvent): void {
    this.dragging.set(false);
    const file: File | undefined = event.dataTransfer?.files[0];
    if (!file) return;
    event.preventDefault();
    if (!this.uploading()) this.picked.emit(file);
  }

  /**
   * Method keepFocus
   * @method keepFocus
   *
   * @description
   * Moves the focus to the button that opens the picker when the focused button of the slot is gone
   * after the render.
   */
  private keepFocus(): void {
    const active: Element | null = this.document.activeElement;
    if (!active || !this.host.contains(active)) return;
    afterNextRender(
      {
        write: (): void => {
          if (!active.isConnected) this.choice()?.nativeElement.focus({ preventScroll: true });
        },
      },
      { injector: this.injector },
    );
  }
  // #endregion
}

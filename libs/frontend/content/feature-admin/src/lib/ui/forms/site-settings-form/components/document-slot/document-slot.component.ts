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
  viewChild,
  type InputSignal,
  type InputSignalWithTransform,
  type OutputEmitterRef,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideFileText, lucideUpload } from '@ng-icons/lucide';
import { ADMIN_MEDIA_LIMITS, type AdminMedia } from '@vfortin/content-web-data-access/admin';
import { ButtonDirective, FieldErrorDirective, KeyComponent } from '@vfortin/ui';
import { fileSize } from '@internal/content-web-feature-admin/lib/utils/file-size/file-size.utils';

/**
 * Component DocumentSlotComponent
 * @class DocumentSlotComponent
 *
 * @description
 * One PDF of a form, as `content-image-slot` shows a picture: the document with « Ouvrir », « Remplacer » and
 * « Retirer », or, without document, one dashed drop zone that is also the button of the file picker. The
 * form owns the value, the upload and the error. The focus follows the button that a new or removed
 * document replaces.
 */
@Component({
  selector: 'content-document-slot',
  imports: [ButtonDirective, FieldErrorDirective, KeyComponent, NgIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-w-0 flex-col gap-3', 'data-slot': 'document-slot' },
  templateUrl: './document-slot.component.html',
})
export class DocumentSlotComponent {
  // #region Properties
  /**
   * Property name
   * @readonly
   *
   * @description
   * Name of the slot, stem of its element ids (`edit-<name>-label`).
   *
   * @type {InputSignal<string>}
   */
  public readonly name: InputSignal<string> = input.required<string>();

  /**
   * Property label
   * @readonly
   *
   * @description
   * What the document is.
   *
   * @type {InputSignal<string>}
   */
  public readonly label: InputSignal<string> = input.required<string>();

  /**
   * Property media
   * @readonly
   *
   * @description
   * Media of the document, empty without document.
   *
   * @type {InputSignal<string>}
   */
  public readonly media: InputSignal<string> = input.required<string>();

  /**
   * Property document
   * @readonly
   *
   * @description
   * File of that media, `null` when the page does not know it.
   *
   * @type {InputSignal<AdminMedia | null>}
   */
  public readonly document: InputSignal<AdminMedia | null> = input.required<AdminMedia | null>();

  /**
   * Property hint
   * @readonly
   *
   * @description
   * What the site does without this document.
   *
   * @type {InputSignal<string | null>}
   */
  public readonly hint: InputSignal<string | null> = input<string | null>(null);

  /**
   * Property error
   * @readonly
   *
   * @description
   * Visible error of the document, if any.
   *
   * @type {InputSignal<string | null>}
   */
  public readonly error: InputSignal<string | null> = input<string | null>(null);

  /**
   * Property uploading
   * @readonly
   *
   * @description
   * Whether a document of this slot is being sent.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly uploading: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property picked
   * @readonly
   *
   * @description
   * File chosen or dropped by the owner; the form checks it and sends it.
   *
   * @type {OutputEmitterRef<File>}
   */
  public readonly picked: OutputEmitterRef<File> = output<File>();

  /**
   * Property removed
   * @readonly
   *
   * @description
   * Request to remove the document.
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
  protected readonly accept: string = ADMIN_MEDIA_LIMITS.documentTypes.join(',');

  /**
   * Property size
   * @readonly
   *
   * @description
   * Size of the document, as the site writes it beside its button.
   *
   * @type {Signal<string>}
   */
  protected readonly size: Signal<string> = computed<string>((): string =>
    fileSize(this.document()?.bytes ?? 0, this.locale),
  );

  /**
   * Property describedBy
   * @readonly
   *
   * @description
   * Description of the button that opens the picker: the document, then its error.
   *
   * @type {Signal<string>}
   */
  protected readonly describedBy: Signal<string> = computed<string>((): string => {
    const stem: string = `edit-${this.name()}`;
    return this.error() ? `${stem}-label ${stem}-error` : `${stem}-label`;
  });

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
   * Lucide icons of the slot.
   */
  protected readonly icons: {
    readonly choose: typeof lucideUpload;
    readonly document: typeof lucideFileText;
  } = { choose: lucideUpload, document: lucideFileText } as const;

  /**
   * Property choice
   * @readonly
   *
   * @description
   * Button that opens the file picker: the drop zone, or « Remplacer » beside a document.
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
   * Property page
   * @readonly
   *
   * @description
   * Web page whose active element is read.
   *
   * @type {Document}
   */
  private readonly page: Document = inject<Document>(DOCUMENT);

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

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Language of the administration, for the size.
   *
   * @type {string}
   */
  private readonly locale: string = inject<string>(LOCALE_ID);
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Keeps the focus in the slot when the document arrives or leaves. The effect runs before the template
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
   * Opens the file picker, unless a document is being sent: the button stays focusable meanwhile.
   *
   * @param {HTMLInputElement} picker - File input.
   *
   * @returns {void}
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
   *
   * @returns {void}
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
   *
   * @returns {void}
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
   *
   * @returns {void}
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
   *
   * @returns {void}
   */
  private keepFocus(): void {
    const active: Element | null = this.page.activeElement;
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

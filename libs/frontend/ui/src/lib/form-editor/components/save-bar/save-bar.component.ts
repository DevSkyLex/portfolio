import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  type EffectCleanupRegisterFn,
  type InputSignal,
  type InputSignalWithTransform,
  type OutputEmitterRef,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideCircleCheck } from '@ng-icons/lucide';
import { ButtonDirective } from '@internal/ui/lib/button/button.directive';
import { KbdDirective } from '@internal/ui/lib/kbd/kbd.directive';
import { ModifierKeyService } from '@internal/ui/lib/kbd/services/modifier-key/modifier-key.service';
import { SpinnerComponent } from '@internal/ui/lib/spinner/spinner.component';
import { SAVE_BAR_NOTICE_MS } from '@internal/ui/lib/form-editor/constants/save-bar-notice.constants';
import type { SaveBarPhase } from '@internal/ui/lib/form-editor/components/save-bar/models/save-bar-phase.type';

/**
 * Component SaveBarComponent
 * @class SaveBarComponent
 *
 * @description
 * Floating save pill of an editor (D43, D59), the last child of its `form` (a column that fills the page):
 * centred, sticky over the content, with the save status, « Abandonner » and the submit button of the
 * form. It shows while there is something to save and while the save runs, says « Enregistré » for a
 * moment after a success, then leaves; a clean form has no bar, and a write that did not start from
 * unsaved values (a deletion, a publication) does not call it. Its host keeps the height of the bar, so
 * that neither its arrival nor its departure moves the page, and never catches the pointer.
 *
 * The status is a live region that stays mounted. The focus survives a save: the field or button that
 * the running save disabled gets it back, and when the bar removes the focused button the focus goes to
 * the enclosing form, which therefore needs `tabindex="-1"`. The form owns the confirmation of
 * `discarded` and the submission; the page owns Ctrl/Cmd+S.
 */
@Component({
  selector: 'ui-save-bar',
  imports: [ButtonDirective, KbdDirective, NgIcon, SpinnerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'pointer-events-none sticky bottom-4 z-10 mt-auto flex h-13 shrink-0 items-end justify-center pointer-coarse:h-14',
    'data-slot': 'save-bar',
  },
  templateUrl: './save-bar.component.html',
})
export class SaveBarComponent {
  // #region Properties
  /**
   * Property dirty
   * @readonly
   *
   * @description
   * Whether the form holds unsaved changes.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly dirty: InputSignalWithTransform<boolean, unknown> = input.required<
    boolean,
    unknown
  >({ transform: booleanAttribute });

  /**
   * Property creating
   * @readonly
   *
   * @description
   * Whether the form edits an entry that does not exist yet: the bar stays, even without a change.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly creating: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property pending
   * @readonly
   *
   * @description
   * Whether a write is running: both buttons are disabled.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly pending: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property canSave
   * @readonly
   *
   * @description
   * Whether the form accepts a save, for a form with a rule of its own; a running write already
   * disables the button.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly canSave: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    true,
    { transform: booleanAttribute },
  );

  /**
   * Property newLabel
   * @readonly
   *
   * @description
   * Status of a new entry without a change yet, agreeing with its name.
   *
   * @type {InputSignal<string>}
   */
  public readonly newLabel: InputSignal<string> = input<string>(
    $localize`:@@ui.saveBar.new:Pas encore enregistré`,
  );

  /**
   * Property discarded
   * @readonly
   *
   * @description
   * Emits when « Abandonner » is pressed; the form confirms, then restores its values.
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly discarded: OutputEmitterRef<void> = output<void>();

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icon of a successful save.
   */
  protected readonly icons: { readonly saved: typeof lucideCircleCheck } = {
    saved: lucideCircleCheck,
  } as const;

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Panel shown and at rest (only its arrival is animated), and status: a narrow page hides the text of
   * the unsaved changes, which both buttons already tell, and the one of the saving beside its spinner, but keeps
   * announcing them.
   */
  protected readonly classes: {
    readonly panel: string;
    readonly idle: string;
    readonly status: string;
    readonly unsaved: string;
    readonly saving: string;
  } = {
    panel:
      'pointer-events-auto relative flex max-w-full items-center gap-4 rounded-full border border-border-control bg-surface-float p-1.5 shadow-float transition-[opacity,translate] duration-(--dur-pop) ease-orbit motion-reduce:transition-none',
    idle: 'translate-y-1.5 opacity-0',
    status: 'flex h-9 min-w-0 items-center gap-2.5 px-3.5 text-sm/5 text-fg',
    unsaved: 'flex h-9 min-w-0 items-center gap-2.5 ps-3.5 text-sm/5 text-fg @max-[30rem]:sr-only',
    saving: 'truncate @max-[30rem]:sr-only',
  };

  /**
   * Property modifier
   * @readonly
   *
   * @description
   * Platform modifier of the save shortcut.
   *
   * @type {ModifierKeyService}
   */
  protected readonly modifier: ModifierKeyService = inject<ModifierKeyService>(ModifierKeyService);

  /**
   * Property host
   * @readonly
   *
   * @description
   * Host element, tested for the focus and from which the enclosing form is found.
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
   * Injector of the focus return, once the controls are enabled again.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);

  /**
   * Property saving
   * @readonly
   *
   * @description
   * Whether the running write started from unsaved values.
   *
   * @type {WritableSignal<boolean>}
   */
  private readonly saving: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property saved
   * @readonly
   *
   * @description
   * Whether the success of the last save still shows.
   *
   * @type {WritableSignal<boolean>}
   */
  private readonly saved: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property origin
   *
   * @description
   * Element that held the focus when the running write started.
   *
   * @type {HTMLElement | null}
   */
  private origin: HTMLElement | null = null;

  /**
   * Property dropped
   *
   * @description
   * Field that lost the focus by being disabled, until another element takes the focus. A browser drops
   * it as soon as the form disables its fields, so before this bar sees the write start.
   *
   * @type {HTMLElement | null}
   */
  private dropped: HTMLElement | null = null;

  /**
   * Property wasUnsaved
   *
   * @description
   * Whether there was something to save at the last look before a write. A form that disables its fields
   * during a write holds no change meanwhile, from the very moment the write starts.
   *
   * @type {boolean}
   */
  private wasUnsaved: boolean = false;

  /**
   * Property discardable
   * @readonly
   *
   * @description
   * Whether « Abandonner » shows: the form holds changes, or the running save started from some.
   *
   * @type {Signal<boolean>}
   */
  protected readonly discardable: Signal<boolean> = computed<boolean>(
    (): boolean => this.dirty() || (this.saving() && !this.creating()),
  );

  /**
   * Property editing
   * @readonly
   *
   * @description
   * Whether there is something to save, or a save running: the buttons show.
   *
   * @type {Signal<boolean>}
   */
  protected readonly editing: Signal<boolean> = computed<boolean>(
    (): boolean => this.dirty() || this.creating() || this.saving(),
  );

  /**
   * Property phase
   * @readonly
   *
   * @description
   * What the bar says, `null` while it is away.
   *
   * @type {Signal<SaveBarPhase | null>}
   */
  protected readonly phase: Signal<SaveBarPhase | null> = computed<SaveBarPhase | null>(
    (): SaveBarPhase | null => {
      if (this.saving()) return 'saving';
      if (this.dirty()) return 'unsaved';
      if (this.creating()) return 'new';
      return this.saved() ? 'saved' : null;
    },
  );

  /**
   * Property labels
   * @readonly
   *
   * @description
   * Status text of each phase.
   *
   * @type {Signal<Readonly<Record<SaveBarPhase, string>>>}
   */
  protected readonly labels: Signal<Readonly<Record<SaveBarPhase, string>>> = computed<
    Readonly<Record<SaveBarPhase, string>>
  >((): Readonly<Record<SaveBarPhase, string>> => ({
    new: this.newLabel(),
    unsaved: $localize`:@@ui.saveBar.unsaved:Modifications non enregistrées`,
    saving: $localize`:@@ui.saveBar.saving:Enregistrement…`,
    saved: $localize`:@@ui.saveBar.saved:Enregistré`,
  }));
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Follows the running save and the focus. A view effect runs before the template removes the buttons,
   * so the focused one is still in place to be tested.
   */
  public constructor() {
    this.watchDroppedFocus();
    effect((onCleanup: EffectCleanupRegisterFn): void => {
      const pending: boolean = this.pending();
      const unsaved: boolean = this.dirty() || this.creating();
      untracked((): void => this.follow(pending, unsaved, onCleanup));
    });
    effect((): void => {
      const pending: boolean = this.pending();
      untracked((): void => (pending ? this.rememberFocus() : this.returnFocus()));
    });
    effect((): void => {
      if (this.discardable()) return;
      untracked((): void => {
        if (this.host.contains(this.document.activeElement)) this.focusForm();
      });
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method follow
   * @method follow
   *
   * @description
   * Tells a save from another write by what it starts from, and a success from a failure by what it
   * leaves: a refused save keeps the changes, so nothing says « Enregistré » when they are discarded
   * later. The changes seen just before the write count: a form may hide them while it runs.
   *
   * @param {boolean} pending - Whether a write is running.
   * @param {boolean} unsaved - Whether there is something to save.
   * @param {EffectCleanupRegisterFn} onCleanup - Registers the end of the notice.
   *
   * @returns {void}
   */
  private follow(pending: boolean, unsaved: boolean, onCleanup: EffectCleanupRegisterFn): void {
    const succeeded: boolean = this.saving() && !pending && !unsaved;
    this.saving.set(pending && (unsaved || this.wasUnsaved || this.saving()));
    if (!pending) this.wasUnsaved = unsaved;
    this.saved.set(succeeded);
    if (!succeeded) return;
    const timer: ReturnType<typeof setTimeout> = setTimeout(
      (): void => this.saved.set(false),
      SAVE_BAR_NOTICE_MS,
    );
    onCleanup((): void => clearTimeout(timer));
  }

  /**
   * Method watchDroppedFocus
   * @method watchDroppedFocus
   *
   * @description
   * Follows the focus that a disabled field drops, on the document because some fields of an editor are
   * outside its form, and with plain listeners because no view depends on it.
   *
   * @returns {void}
   */
  private watchDroppedFocus(): void {
    const left = ({ target }: FocusEvent): void => {
      this.dropped = target instanceof HTMLElement && target.matches(':disabled') ? target : null;
    };
    const taken = (): void => {
      this.dropped = null;
    };
    this.document.addEventListener('focusout', left);
    this.document.addEventListener('focusin', taken);
    inject<DestroyRef>(DestroyRef).onDestroy((): void => {
      this.document.removeEventListener('focusout', left);
      this.document.removeEventListener('focusin', taken);
    });
  }

  /**
   * Method rememberFocus
   * @method rememberFocus
   *
   * @description
   * Keeps the focused element when a write starts, or the one that the write has just disabled.
   *
   * @returns {void}
   */
  private rememberFocus(): void {
    const active: Element | null = this.document.activeElement;
    this.origin =
      active instanceof HTMLElement && active !== this.document.body ? active : this.dropped;
  }

  /**
   * Method returnFocus
   * @method returnFocus
   *
   * @description
   * Gives the focus back once the write has ended and the controls are enabled, unless it went
   * elsewhere meanwhile; the form takes it when the element is gone.
   *
   * @returns {void}
   */
  private returnFocus(): void {
    const origin: HTMLElement | null = this.origin;
    this.origin = null;
    if (!origin) return;
    afterNextRender(
      {
        write: (): void => {
          const active: Element | null = this.document.activeElement;
          if (active && active !== this.document.body) return;
          origin.focus({ preventScroll: true });
          if (this.document.activeElement !== origin) this.focusForm();
        },
      },
      { injector: this.injector },
    );
  }

  /**
   * Method focusForm
   * @method focusForm
   *
   * @description
   * Focuses the enclosing form without scrolling.
   *
   * @returns {void}
   */
  private focusForm(): void {
    this.host.closest('form')?.focus({ preventScroll: true });
  }
  // #endregion
}

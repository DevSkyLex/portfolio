import { LiveAnnouncer } from '@angular/cdk/a11y';
import {
  CDK_DRAG_CONFIG,
  CdkDrag,
  CdkDragHandle,
  CdkDropList,
  type CdkDragDrop,
  type DragDropConfig,
} from '@angular/cdk/drag-drop';
import {
  DestroyRef,
  Directive,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  type InputSignal,
  type OutputEmitterRef,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { cn } from '@internal/ui/lib/class-names/class-names.utils';
import type { SortableMove } from '@internal/ui/lib/sortable/models/sortable-move/sortable-move.interface';

/**
 * Type SortableLayout
 * @type SortableLayout
 *
 * @description
 * How the items of a sortable list follow one another: one under the other, or side by side on as
 * many lines as they need.
 */
export type SortableLayout = 'column' | 'wrap';

/**
 * Constant SORTABLE_PREVIEW
 *
 * @description
 * Look of the dragged item: a raised card for a row, a raised pill for an item of a wrapped list. The
 * CDK clones the item into the body, so its look comes from these classes, not from a stylesheet.
 *
 * @type {Readonly<Record<SortableLayout, string[]>>}
 */
const SORTABLE_PREVIEW: Readonly<Record<SortableLayout, string[]>> = {
  column: [
    // Important: the CDK strips the ground, the border and the padding of its preview, in a later layer.
    'rounded-xl',
    'border!',
    'border-border-control!',
    'bg-surface-float!',
    'px-3!',
    'py-3!',
    'shadow-float',
  ],
  wrap: [
    'rounded-full',
    'border!',
    'border-border-control!',
    'bg-surface-float!',
    'p-0.5!',
    'shadow-float',
  ],
};

/**
 * Constant SORTABLE_DRAG_CONFIG
 *
 * @description
 * Drag behaviour of every item of a sortable list, kept inside the list: the one of a column, which an
 * item of a wrapped list replaces.
 *
 * @type {DragDropConfig}
 */
const SORTABLE_DRAG_CONFIG: DragDropConfig = {
  lockAxis: 'y',
  previewClass: SORTABLE_PREVIEW.column,
};

/**
 * Directive SortableListDirective
 * @class SortableListDirective
 *
 * @description
 * List whose `uiSortableItem`s reorder by dragging their `uiSortableHandle`, or with the handle's arrow
 * keys (the CDK drag-and-drop has no keyboard support), with a polite announcement of the new position.
 * It emits `moved`; the owner applies the move to its array. `layout="wrap"` sorts items laid out side by
 * side on several lines, such as tags.
 *
 * From the press to the drop, the list keeps the height it had: the CDK takes the lifted item out of its
 * place for an instant, and at its end the page, shorter, would scroll under the pointer.
 */
@Directive({
  selector: '[uiSortableList]',
  hostDirectives: [{ directive: CdkDropList, inputs: ['cdkDropListDisabled: disabled'] }],
  providers: [{ provide: CDK_DRAG_CONFIG, useValue: SORTABLE_DRAG_CONFIG }],
  host: {
    'data-slot': 'sortable-list',
    class: 'has-[>.cdk-drag-placeholder]:min-h-(--held-height) data-pressed:min-h-(--held-height)',
    '[attr.data-pressed]': 'pressed() ? "" : null',
    '[style.--held-height.px]': 'heldHeight()',
    '(pointerdown)': 'press()',
    '(window:pointerup)': 'pressed.set(false)',
    '(window:pointercancel)': 'pressed.set(false)',
  },
})
export class SortableListDirective {
  // #region Properties
  /**
   * Property layout
   * @readonly
   *
   * @description
   * One item under the other, or side by side on several lines.
   *
   * @type {InputSignal<SortableLayout>}
   */
  public readonly layout: InputSignal<SortableLayout> = input<SortableLayout>('column');

  /**
   * Property moved
   * @readonly
   *
   * @description
   * Emits each move that changed an item's position.
   *
   * @type {OutputEmitterRef<SortableMove>}
   */
  public readonly moved: OutputEmitterRef<SortableMove> = output<SortableMove>();

  /**
   * Property heldHeight
   * @readonly
   *
   * @description
   * Height of the list when the pointer went down, in pixels.
   *
   * @type {WritableSignal<number | null>}
   */
  protected readonly heldHeight: WritableSignal<number | null> = signal<number | null>(null);

  /**
   * Property pressed
   * @readonly
   *
   * @description
   * Whether a pointer is down on the list; `:active` does not say it of a finger.
   *
   * @type {WritableSignal<boolean>}
   */
  protected readonly pressed: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property host
   * @readonly
   *
   * @description
   * List element.
   *
   * @type {HTMLElement}
   */
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property dropList
   * @readonly
   *
   * @description
   * CDK drop list carrying the pointer sorting.
   *
   * @type {CdkDropList}
   */
  private readonly dropList: CdkDropList = inject<CdkDropList>(CdkDropList);

  /**
   * Property announcer
   * @readonly
   *
   * @description
   * Live region announcing a keyboard move.
   *
   * @type {LiveAnnouncer}
   */
  private readonly announcer: LiveAnnouncer = inject<LiveAnnouncer>(LiveAnnouncer);
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Sorts along the layout and forwards the pointer drops that moved an item.
   */
  public constructor() {
    effect((): void => {
      const wrapped: boolean = this.layout() === 'wrap';
      this.dropList.orientation = wrapped ? 'mixed' : 'vertical';
      this.dropList.lockAxis = wrapped ? null : 'y';
    });
    const subscription: { unsubscribe(): void } = this.dropList.dropped.subscribe(
      (drop: CdkDragDrop<unknown>): void => {
        if (drop.previousIndex === drop.currentIndex) return;
        this.moved.emit({
          previousIndex: drop.previousIndex,
          currentIndex: drop.currentIndex,
          keyboard: false,
        });
      },
    );
    inject<DestroyRef>(DestroyRef).onDestroy((): void => subscription.unsubscribe());
  }
  // #endregion

  // #region Methods
  /**
   * Method press
   * @method press
   *
   * @description
   * Notes the height that the list keeps while an item may be lifted.
   *
   * @returns {void}
   */
  protected press(): void {
    this.heldHeight.set(this.host.offsetHeight);
    this.pressed.set(true);
  }

  /**
   * Method moveBy
   * @method moveBy
   *
   * @description
   * Moves an item one place back or forward from its handle's keyboard, within the list, and announces
   * its new position (« Position 2 sur 5 »).
   *
   * @param {number} index - Current position of the item.
   * @param {-1 | 1} offset - Direction.
   *
   * @returns {void}
   */
  public moveBy(index: number, offset: -1 | 1): void {
    if (this.dropList.disabled) return;
    const count: number = this.dropList.getSortedItems().length;
    const target: number = index + offset;
    if (target < 0 || target >= count) return;
    this.moved.emit({ previousIndex: index, currentIndex: target, keyboard: true });
    void this.announcer.announce(
      $localize`:@@ui.sortable.position:Position ${target + 1}:position: sur ${count}:count:`,
    );
  }
  // #endregion
}

/**
 * Directive SortableItemDirective
 * @class SortableItemDirective
 *
 * @description
 * Item of a `uiSortableList`, dragged by its `uiSortableHandle` only. While it is dragged, its place
 * shows a faded copy; its neighbours slide out of the way and it settles into place with the
 * `--dur-roll` motion (none with reduced motion).
 */
@Directive({
  selector: '[uiSortableItem]',
  hostDirectives: [CdkDrag],
  host: { '[class]': 'classes()', 'data-slot': 'sortable-item' },
})
export class SortableItemDirective {
  // #region Properties
  /**
   * Property index
   * @readonly
   *
   * @description
   * Position of the item in the list, used by its handle's keyboard moves.
   *
   * @type {InputSignal<number>}
   */
  public readonly index: InputSignal<number> = input.required<number>({ alias: 'uiSortableItem' });

  /**
   * Property class
   * @readonly
   *
   * @description
   * Caller classes merged with the drag states.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Drag states on the CDK classes: the faded placeholder, the sliding neighbours, the drop.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>(() =>
    cn(
      '[&.cdk-drag-placeholder]:opacity-30',
      '[.cdk-drop-list-dragging_&]:transition-transform [.cdk-drop-list-dragging_&]:duration-(--dur-roll) [.cdk-drop-list-dragging_&]:ease-orbit',
      '[&.cdk-drag-animating]:transition-transform [&.cdk-drag-animating]:duration-(--dur-roll) [&.cdk-drag-animating]:ease-orbit',
      'motion-reduce:transition-none',
      this.class(),
    ),
  );
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Frees the item of a wrapped list from the vertical axis and gives it the look of a pill.
   */
  public constructor() {
    const list: SortableListDirective | null = inject<SortableListDirective>(
      SortableListDirective,
      { optional: true },
    );
    const drag: CdkDrag = inject<CdkDrag>(CdkDrag);
    if (!list) return;
    effect((): void => {
      const layout: SortableLayout = list.layout();
      drag.lockAxis = layout === 'wrap' ? null : 'y';
      drag.previewClass = SORTABLE_PREVIEW[layout];
    });
  }
  // #endregion
}

/**
 * Directive SortableHandleDirective
 * @class SortableHandleDirective
 *
 * @description
 * Grip button of a `uiSortableItem`: the pointer drags the item from it, ArrowUp / ArrowDown move the
 * item one place (ArrowLeft / ArrowRight in a wrapped list; `aria-keyshortcuts` names them). The caller gives it its accessible name (« Déplacer le lien
 * 2 ») and its look (`uiBtn`, a grip icon).
 */
@Directive({
  selector: 'button[uiSortableHandle]',
  hostDirectives: [CdkDragHandle],
  host: {
    'data-slot': 'sortable-handle',
    class: 'cursor-grab touch-none active:cursor-grabbing',
    '[attr.aria-keyshortcuts]': 'keys().join(" ")',
    '(keydown)': 'onKeydown($event)',
  },
})
export class SortableHandleDirective {
  // #region Properties
  /**
   * Property list
   * @readonly
   *
   * @description
   * Enclosing list, which applies keyboard moves.
   *
   * @type {SortableListDirective}
   */
  private readonly list: SortableListDirective =
    inject<SortableListDirective>(SortableListDirective);

  /**
   * Property item
   * @readonly
   *
   * @description
   * Item the handle moves.
   *
   * @type {SortableItemDirective}
   */
  private readonly item: SortableItemDirective =
    inject<SortableItemDirective>(SortableItemDirective);

  /**
   * Property keys
   * @readonly
   *
   * @description
   * Keys that move the item back and forward.
   *
   * @type {Signal<readonly [string, string]>}
   */
  protected readonly keys: Signal<readonly [string, string]> = computed<readonly [string, string]>(
    (): readonly [string, string] =>
      this.list.layout() === 'wrap' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'],
  );
  // #endregion

  // #region Methods
  /**
   * Method onKeydown
   * @method onKeydown
   *
   * @description
   * Moves the item one place with an unmodified arrow key of the layout.
   *
   * @param {KeyboardEvent} event - Key pressed on the handle.
   *
   * @returns {void}
   */
  protected onKeydown(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const place: number = this.keys().indexOf(event.key);
    if (place === -1) return;
    event.preventDefault();
    this.list.moveBy(this.item.index(), place === 0 ? -1 : 1);
  }
  // #endregion
}

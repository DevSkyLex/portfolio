import {
  afterNextRender,
  signal,
  type Injector,
  type Signal,
  type WritableSignal,
} from '@angular/core';

/**
 * Interface FoldedRows
 * @interface FoldedRows
 *
 * @description
 * Which rows of a list are open, each by its key so that a moved row keeps its state.
 */
export interface FoldedRows<Key extends string> {
  // #region Properties
  /**
   * Property opened
   * @readonly
   *
   * @description
   * Keys of the open rows.
   *
   * @type {Signal<ReadonlySet<Key>>}
   */
  readonly opened: Signal<ReadonlySet<Key>>;

  /**
   * Property still
   * @readonly
   *
   * @description
   * Whether the rows open without motion.
   *
   * @type {Signal<boolean>}
   */
  readonly still: Signal<boolean>;
  // #endregion

  // #region Methods
  /**
   * Method toggle
   * @method toggle
   *
   * @description
   * Opens or closes a row.
   *
   * @param {Key} key - Row.
   * @param {boolean} open - Its new state.
   *
   * @returns {void}
   */
  toggle(key: Key, open: boolean): void;

  /**
   * Method reveal
   * @method reveal
   *
   * @description
   * Opens rows at once, for the next render to give the focus to a field of theirs: a row that unfolds is
   * still hidden during its first frame, and refuses it.
   *
   * @param {readonly Key[]} keys - Rows.
   *
   * @returns {void}
   */
  reveal(keys: readonly Key[]): void;
  // #endregion
}

/**
 * Function foldedRows
 *
 * @description
 * State of the rows of a list, all closed at first.
 *
 * @param {Injector} injector - Injector of the component that draws them.
 *
 * @returns {FoldedRows<Key>} The state.
 */
export function foldedRows<Key extends string>(injector: Injector): FoldedRows<Key> {
  const opened: WritableSignal<ReadonlySet<Key>> = signal<ReadonlySet<Key>>(new Set<Key>());
  const still: WritableSignal<boolean> = signal<boolean>(false);
  return {
    opened: opened.asReadonly(),
    still: still.asReadonly(),
    toggle(key: Key, open: boolean): void {
      opened.update((keys: ReadonlySet<Key>): ReadonlySet<Key> => {
        const next: Set<Key> = new Set<Key>(keys);
        if (open) next.add(key);
        else next.delete(key);
        return next;
      });
    },
    reveal(keys: readonly Key[]): void {
      if (keys.length === 0) return;
      still.set(true);
      opened.update(
        (current: ReadonlySet<Key>): ReadonlySet<Key> => new Set<Key>([...current, ...keys]),
      );
      // Read last, once the focus has been given in the same render.
      afterNextRender({ read: (): void => still.set(false) }, { injector });
    },
  };
}

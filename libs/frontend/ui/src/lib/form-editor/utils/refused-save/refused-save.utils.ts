import { linkedSignal, type WritableSignal } from '@angular/core';

/**
 * Function refusedSave
 *
 * @description
 * Whether a save met errors that are not all corrected yet: the form sets it when it refuses a save, and it goes back
 * to `false` once nothing is wrong. A notice above a form waits for it, because one that comes while a field is left
 * moves the button being pressed from under the pointer.
 *
 * @example
 * ```ts
 * private readonly refused: WritableSignal<boolean> = refusedSave((): boolean => this.entryForm().invalid());
 * ```
 *
 * @param {() => boolean} invalid - Whether the form holds an error.
 *
 * @returns {WritableSignal<boolean>} The state.
 */
export function refusedSave(invalid: () => boolean): WritableSignal<boolean> {
  return linkedSignal<boolean, boolean>({
    source: invalid,
    computation: (wrong: boolean, previous?: { readonly value: boolean }): boolean =>
      wrong && (previous?.value ?? false),
  });
}

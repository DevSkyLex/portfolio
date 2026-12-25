import { signal, type WritableSignal } from '@angular/core';
import { refusedSave } from '@internal/ui/lib/form-editor/utils/refused-save/refused-save.utils';

describe('refusedSave', (): void => {
  it('waits for the refusal, then lasts until every error is corrected', (): void => {
    const invalid: WritableSignal<boolean> = signal<boolean>(true);
    const refused: WritableSignal<boolean> = refusedSave(invalid);
    // A field left with an error is not a refused save.
    expect(refused()).toBe(false);
    refused.set(true);
    expect(refused()).toBe(true);
    invalid.set(false);
    expect(refused()).toBe(false);
    // A new error waits for the next save.
    invalid.set(true);
    expect(refused()).toBe(false);
  });
});

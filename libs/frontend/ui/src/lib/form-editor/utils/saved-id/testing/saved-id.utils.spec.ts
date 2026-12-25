import { savedId } from '@internal/ui/lib/form-editor/utils/saved-id/saved-id.utils';

describe('savedId', (): void => {
  it('gives the identifier of a saved item, none at the address of a new one', (): void => {
    expect(savedId('4f1c')).toBe('4f1c');
    expect(savedId('new')).toBeUndefined();
    expect(savedId(undefined)).toBeUndefined();
  });
});

import { leavesPhoneHeader } from '@internal/web-shell/lib/layout/site-layout/utils/phone-action/phone-action.utils';

describe('leavesPhoneHeader', (): void => {
  it('keeps the labels of the site in the header of a phone, and no longer one', (): void => {
    expect(['Me contacter', 'Contact me'].map(leavesPhoneHeader)).toEqual([false, false]);
    expect(leavesPhoneHeader('Me contacter !')).toBe(true);
  });
});

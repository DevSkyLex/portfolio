import { mailAddress } from '@internal/contact-web-feature-admin/lib/utils/mail-address/mail-address.utils';

describe('mailAddress', () => {
  it('takes the address out of a mailbox with a name', () => {
    expect(mailAddress('Portfolio <noreply@example.test>')).toBe('noreply@example.test');
    expect(mailAddress('"Doe, Jane" < jane@example.test > ')).toBe('jane@example.test');
  });

  it('keeps an address written alone', () => {
    expect(mailAddress(' contact@example.test ')).toBe('contact@example.test');
  });
});

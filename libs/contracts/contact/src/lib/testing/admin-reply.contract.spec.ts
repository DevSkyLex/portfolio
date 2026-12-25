import {
  ContactReplyListSchema,
  ContactReplyRequestSchema,
} from '@internal/contact-contracts/lib/admin-reply.contract';
import list from '@internal/contact-contracts/lib/testing/contact-reply-list.fixture.json';

describe('ContactReplyListSchema', (): void => {
  it('accepts the fixture shared by the service and the inbox screen', (): void => {
    expect(ContactReplyListSchema.parse(list)).toEqual(list);
  });
});

describe('ContactReplyRequestSchema', (): void => {
  it('trims the text and drops a recipient', (): void => {
    expect(
      ContactReplyRequestSchema.parse({ subject: ' Re ', body: ' Bonjour ', to: 'x@exemple.fr' }),
    ).toEqual({ subject: 'Re', body: 'Bonjour' });
  });

  it.each([
    { subject: ' ', body: 'Bonjour' },
    { subject: 'x'.repeat(201), body: 'Bonjour' },
    { subject: 'Re', body: '' },
    { subject: 'Re', body: 'x'.repeat(5001) },
  ])('refuses a text out of bounds (%#)', (request): void => {
    expect(ContactReplyRequestSchema.safeParse(request).success).toBe(false);
  });
});

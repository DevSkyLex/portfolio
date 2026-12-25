import {
  ContactReply,
  type ContactReplyProps,
} from '@internal/contact-domain/lib/reply/contact-reply';

/**
 * Constant valid
 * @readonly
 *
 * @description
 * Reply as typed, with stray whitespace and a header injection attempt.
 *
 * @type {ContactReplyProps}
 */
const valid: ContactReplyProps = {
  id: 'r1',
  messageId: 'm1',
  subject: ' Re : votre projet\r\nBcc: x@exemple.fr ',
  body: 'Bonjour,\r\n\r\nMerci {{name}}.\n',
  createdAt: new Date('2026-11-03T10:00:00Z'),
};

describe('ContactReply', (): void => {
  it('normalizes its text and keeps braces as written', (): void => {
    const reply: ContactReply = ContactReply.compose(valid);
    expect(reply.id).toBe('r1');
    expect(reply.snapshot()).toEqual({
      ...valid,
      subject: 'Re : votre projet Bcc: x@exemple.fr',
      body: 'Bonjour,\n\nMerci {{name}}.',
    });
  });

  it.each([
    ['subject', { subject: ' ' }],
    ['subject', { subject: 'x'.repeat(201) }],
    ['body', { body: '\n' }],
    ['body', { body: 'x'.repeat(5001) }],
  ])('refuses an invalid %s', (field, override): void => {
    expect((): ContactReply => ContactReply.compose({ ...valid, ...override })).toThrow(
      expect.objectContaining({ code: 'contact.invalid-mail', details: [field] }),
    );
  });

  it('rehydrates unchanged', (): void => {
    expect(ContactReply.rehydrate(valid).snapshot()).toEqual(valid);
  });
});

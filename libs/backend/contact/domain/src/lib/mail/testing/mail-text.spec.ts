import { isMailAddress, plainText, singleLine } from '@internal/contact-domain/lib/mail/mail-text';

describe('isMailAddress', (): void => {
  it.each(['camille@exemple.fr', 'c.martin+site@sous.exemple-long.fr'])(
    'accepts %s',
    (value): void => {
      expect(isMailAddress(value)).toBe(true);
    },
  );

  it.each([
    'camille@exemple',
    'a@exemple.fr,b@exemple.fr',
    'a@exemple.fr;b@exemple.fr',
    '<a@exemple.fr>',
    '"a"@exemple.fr',
    'a@exemple.fr\r\nBcc: b@exemple.fr',
    'a b@exemple.fr',
    'a@-exemple.fr',
  ])('refuses %j', (value): void => {
    expect(isMailAddress(value)).toBe(false);
  });
});

describe('singleLine', (): void => {
  it('turns line breaks and control characters into one space', (): void => {
    expect(singleLine('  a\r\nb\u0000\u2028c \t d ')).toBe('a b c d');
  });
});

describe('plainText', (): void => {
  it('keeps lines and tabs, drops other control characters', (): void => {
    expect(plainText(' a\r\nb\rc\u0007\td\n')).toBe('a\nb\nc\td');
  });
});

describe('half characters', (): void => {
  it('replaces half an emoji and keeps a whole one', (): void => {
    expect(singleLine('a\ud83d 👋')).toBe('a\ufffd 👋');
    expect(plainText('a\udc4b\n👋')).toBe('a\ufffd\n👋');
  });
});

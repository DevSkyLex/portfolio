import { bindPunctuation } from '@internal/ui/lib/bind-punctuation/bind-punctuation.utils';

describe('bindPunctuation', (): void => {
  it('binds the double marks and the quotes to their word', (): void => {
    expect(bindPunctuation('Un usage : « lire » ; et après ?\nOui !')).toBe(
      'Un usage\u00a0: «\u00a0lire\u00a0»\u00a0; et après\u00a0?\nOui\u00a0!',
    );
  });

  it('binds an inverted pronoun to its verb, with the hyphen the owner typed', (): void => {
    expect(bindPunctuation('Les exemples utilisent-ils des données ? Y a-t-il un essai ?')).toBe(
      'Les exemples utilisent-\u2060ils des données\u00a0? Y a-\u2060t-\u2060il un essai\u00a0?',
    );
    expect(bindPunctuation('Avez-vous une démo ?')).toBe('Avez-\u2060vous une démo\u00a0?');
  });

  it('leaves the hyphens of the other words as they are', (): void => {
    expect(bindPunctuation('Un cessez-le-feu, un arc-en-ciel, un sous-onglet.')).toBe(
      'Un cessez-le-feu, un arc-en-ciel, un sous-onglet.',
    );
  });

  it('adds nothing to a text it has already bound', (): void => {
    const bound: string = bindPunctuation('« Où en est-il ? »');
    expect(bindPunctuation(bound)).toBe(bound);
  });

  it('leaves a text without a space before its marks as it is', (): void => {
    expect(bindPunctuation('One use: reading; what else?')).toBe('One use: reading; what else?');
  });

  it('gives nothing where the owner wrote nothing', (): void => {
    expect(bindPunctuation(null)).toBeNull();
  });
});

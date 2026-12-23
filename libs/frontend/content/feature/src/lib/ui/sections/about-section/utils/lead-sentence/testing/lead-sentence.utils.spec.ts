import { splitLeadSentence } from '@internal/content-web-feature/lib/ui/sections/about-section/utils/lead-sentence/lead-sentence.utils';

describe('splitLeadSentence', (): void => {
  it('cuts after the first sentence', (): void => {
    expect(
      splitLeadSentence(' Je suis développeur à Blois. Je crée des sites. Et des API. '),
    ).toEqual({
      lead: 'Je suis développeur à Blois.',
      rest: 'Je crée des sites. Et des API.',
    });
    expect(splitLeadSentence('Une question ?\nUne réponse.')).toEqual({
      lead: 'Une question ?',
      rest: 'Une réponse.',
    });
  });

  it('keeps closing quotes with their sentence', (): void => {
    expect(splitLeadSentence('« Tout est testé. » Voilà la règle.')).toEqual({
      lead: '« Tout est testé. »',
      rest: 'Voilà la règle.',
    });
  });

  it('takes neither a name with a dot nor an abbreviation for the end of a sentence', (): void => {
    expect(splitLeadSentence('J’utilise Node.js, Nx, etc. pour mes services.')).toEqual({
      lead: 'J’utilise Node.js, Nx, etc. pour mes services.',
      rest: '',
    });
  });

  it('keeps a title with the name it announces, not a short word at the end of a sentence', (): void => {
    expect(splitLeadSentence('J’ai travaillé avec M. Dupont et le Dr. Martin. Puis seul.')).toEqual(
      {
        lead: 'J’ai travaillé avec M. Dupont et le Dr. Martin.',
        rest: 'Puis seul.',
      },
    );
    expect(splitLeadSentence('Je conçois des API. Je les teste.')).toEqual({
      lead: 'Je conçois des API.',
      rest: 'Je les teste.',
    });
  });

  it('returns a single sentence, or an empty statement, whole', (): void => {
    expect(splitLeadSentence('Phrase.')).toEqual({ lead: 'Phrase.', rest: '' });
    expect(splitLeadSentence('')).toEqual({ lead: '', rest: '' });
  });
});

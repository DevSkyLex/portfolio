import { titleScale } from '@internal/content-web-feature/lib/ui/sections/utils/title-scale/title-scale.utils';

describe('titleScale', (): void => {
  it('keeps the size of the drawing for the lines of the site, and for those that are no wider', (): void => {
    expect(titleScale([null, null])).toBeNull();
    expect(titleScale(['Développeur web', 'fullstack à Blois.'])).toBeNull();
    // As many letters as the widest line of the site has room for, in narrow ones.
    expect(titleScale([null, 'il fit fi : il filtrait.'])).toBeNull();
  });

  it('shrinks both lines to the width of the wider one', (): void => {
    const wide: string = 'Développement web mobile';
    expect(titleScale([wide, null])).toBeCloseTo(0.63, 2);
    expect(titleScale([null, wide])).toBe(titleScale([wide, 'à Blois.']));
  });

  it('looks at the width of the letters, not at their number', (): void => {
    const narrow: number = titleScale(['du serveur à l’interface']) ?? 1;
    const capitals: number = titleScale(['MON PORTFOLIO WEB MOBILE']) ?? 1;
    expect(narrow).toBeCloseTo(0.76, 2);
    expect(capitals).toBeCloseTo(0.56, 2);
  });
});

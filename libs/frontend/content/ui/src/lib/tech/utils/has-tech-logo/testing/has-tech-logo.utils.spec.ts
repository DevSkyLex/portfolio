import { TECH_LOGOS } from '@internal/content-web-ui/lib/tech/constants/tech-logos.constants';
import { TECHS } from '@internal/content-web-ui/lib/tech/constants/techs.constants';
import { TECHS_WITHOUT_LOGO } from '@internal/content-web-ui/lib/tech/constants/techs-without-logo.constants';
import { hasTechLogo } from '@internal/content-web-ui/lib/tech/utils/has-tech-logo/has-tech-logo.utils';

describe('hasTechLogo', (): void => {
  it('knows the few keys of the catalogue that a symbol stands for', (): void => {
    const keys: string[] = Object.keys(TECHS);
    expect(keys.filter((key: string): boolean => !hasTechLogo(key)).sort()).toEqual(
      [...TECHS_WITHOUT_LOGO].sort(),
    );
    // None of them leaves a hole: the symbol is among the logos.
    expect(keys.filter((key: string): boolean => !Object.hasOwn(TECH_LOGOS, key))).toEqual([]);
  });

  it('reads another spelling, and finds nothing outside the catalogue', (): void => {
    expect(hasTechLogo('Docker-Compose')).toBe(true);
    expect(hasTechLogo('cobol')).toBe(false);
  });
});

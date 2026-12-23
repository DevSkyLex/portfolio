import { TECH_LOGOS } from '@internal/content-web-ui/lib/tech/constants/tech-logos.constants';
import { TECHS } from '@internal/content-web-ui/lib/tech/constants/techs.constants';
import { hasTechLogo } from '@internal/content-web-ui/lib/tech/utils/has-tech-logo/has-tech-logo.utils';

describe('hasTechLogo', (): void => {
  it('agrees with the logos for every key of the catalogue', (): void => {
    const keys: string[] = Object.keys(TECHS);
    expect(keys.filter(hasTechLogo)).toEqual(
      keys.filter((key: string): boolean => Object.hasOwn(TECH_LOGOS, key)),
    );
  });

  it('reads another spelling, and finds nothing outside the catalogue', (): void => {
    expect(hasTechLogo('Docker-Compose')).toBe(true);
    expect(hasTechLogo('cobol')).toBe(false);
  });
});

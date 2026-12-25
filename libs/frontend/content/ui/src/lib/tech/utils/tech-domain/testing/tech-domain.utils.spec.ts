import { TECH_DOMAINS } from '@internal/content-web-ui/lib/tech/constants/tech-domains.constants';
import { TECHS } from '@internal/content-web-ui/lib/tech/constants/techs.constants';
import { techDomain } from '@internal/content-web-ui/lib/tech/utils/tech-domain/tech-domain.utils';

describe('techDomain', (): void => {
  it('classifies a technology whatever its spelling, a tool by default', (): void => {
    expect(techDomain('angular')).toBe('interface');
    expect(techDomain('NestJS')).toBe('api');
    expect(techDomain('postgresql')).toBe('database');
    expect(techDomain('flutter')).toBe('mobile');
    expect(techDomain('docker')).toBe('tools');
    expect(techDomain('unknown-tech')).toBe('tools');
  });

  it('classifies catalogue keys only, each of them once', (): void => {
    const keys: string[] = Object.values(TECH_DOMAINS).flat();
    expect(keys.filter((key: string): boolean => !(key in TECHS))).toEqual([]);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

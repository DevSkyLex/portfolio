import { TECH_HUES } from '@internal/content-web-ui/lib/tech-keys/constants/tech-hues.constants';
import {
  techHues,
  techLight,
} from '@internal/content-web-ui/lib/tech-keys/utils/tech-hues/tech-hues.utils';
import { TECHS } from '@internal/content-web-ui/lib/tech/constants/techs.constants';

describe('the hues of the technologies', (): void => {
  it('belong to technologies of the catalogue and are written as six digits', (): void => {
    for (const [key, hues] of Object.entries(TECH_HUES)) {
      expect(TECHS, key).toHaveProperty([key]);
      for (const hue of hues) expect(hue).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('follow the aliases, and are neutral for the others', (): void => {
    expect(techHues('postgres')).toEqual(['#4169e1', '#4169e1']);
    expect(techHues('symfony')).toEqual(techHues('constructor'));
  });

  it('light the room with their middle', (): void => {
    expect(techLight('typescript')).toBe('rgb(49 120 198)');
    expect(techLight('angular')).toBe('rgb(203 38 162)');
  });
});

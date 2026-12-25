import { TECHS } from '@internal/content-web-ui/lib/tech/constants/techs.constants';
import { TECHS_WITHOUT_LOGO } from '@internal/content-web-ui/lib/tech/constants/techs-without-logo.constants';
import { techKey } from '@internal/content-web-ui/lib/tech/utils/tech-key/tech-key.utils';

/**
 * Function hasTechLogo
 *
 * @description
 * Whether a technology has a logo of its own, without loading the logos.
 *
 * @param {string} tech - Technology key or a spelling of it.
 *
 * @returns {boolean} `false` for a plain symbol and for a key outside the catalogue.
 */
export function hasTechLogo(tech: string): boolean {
  const key: string = techKey(tech);
  return Object.hasOwn(TECHS, key) && !TECHS_WITHOUT_LOGO.has(key);
}

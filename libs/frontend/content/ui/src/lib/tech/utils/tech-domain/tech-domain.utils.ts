import { TECH_DOMAINS } from '@internal/content-web-ui/lib/tech/constants/tech-domains.constants';
import type { TechDomain } from '@internal/content-web-ui/lib/tech/models/tech-domain/tech-domain.type';
import { techKey } from '@internal/content-web-ui/lib/tech/utils/tech-key/tech-key.utils';

/** Domain of each classified key. */
const DOMAIN_BY_KEY: ReadonlyMap<string, TechDomain> = new Map<string, TechDomain>(
  (Object.entries(TECH_DOMAINS) as [TechDomain, readonly string[]][]).flatMap(
    ([domain, keys]: [TechDomain, readonly string[]]): [string, TechDomain][] =>
      keys.map((key: string): [string, TechDomain] => [key, domain]),
  ),
);

/**
 * Function techDomain
 *
 * @description
 * Part of an application a technology belongs to, whatever its spelling.
 *
 * @param {string} tech - Technology key or a spelling of it.
 *
 * @returns {TechDomain} Its domain, `tools` when it is not classified.
 */
export function techDomain(tech: string): TechDomain {
  return DOMAIN_BY_KEY.get(techKey(tech)) ?? 'tools';
}

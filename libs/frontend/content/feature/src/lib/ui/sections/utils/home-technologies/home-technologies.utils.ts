import type { SiteContentService } from '@vfortin/content-web-data-access';
import { hasTechLogo, leadingTechs, techKey, technologyRows } from '@vfortin/content-web-ui';

/** Technologies named in the first screen. */
const MAIN_TECHNOLOGIES: number = 6;

/**
 * Function homeTechnologies
 *
 * @description
 * Technologies of the home page: the skills of the administration, or those of the projects while it
 * holds none.
 *
 * @param {SiteContentService} content - Content of the active locale.
 *
 * @returns {ReturnType<SiteContentService['skills']>} Columns by domain.
 */
export function homeTechnologies(
  content: SiteContentService,
): ReturnType<SiteContentService['skills']> {
  const skills: ReturnType<SiteContentService['skills']> = content.skills();
  return skills.length > 0 ? skills : technologyRows(content.projects());
}

/**
 * Function mainTechnologies
 *
 * @description
 * Technologies of the first screen: the first ones that the owner chose (D61), or the first ones of each domain.
 *
 * @param {SiteContentService} content - Content of the active locale.
 *
 * @returns {string[]} Technology keys, in the order shown.
 */
export function mainTechnologies(content: SiteContentService): string[] {
  // The settings may hold two names of one technology, `postgres` and `postgresql`: the first screen says it once.
  const chosen: readonly string[] = [...new Set<string>(content.site().heroTechs.map(techKey))];
  return chosen.length > 0
    ? chosen.slice(0, MAIN_TECHNOLOGIES)
    : leadingTechs(homeTechnologies(content), MAIN_TECHNOLOGIES);
}

/**
 * Function padTechnologies
 *
 * @description
 * Technologies of the keys around the main ones, the first ones nearest: those that the owner chose, then every one of the
 * home page, so that a short choice leaves no blank key. The pad prints each once.
 *
 * @param {SiteContentService} content - Content of the active locale.
 *
 * @returns {string[]} Technology keys, main ones included.
 */
export function padTechnologies(content: SiteContentService): string[] {
  return [
    ...content.site().heroTechs,
    ...homeTechnologies(content).flatMap(
      ({ techs }: ReturnType<typeof homeTechnologies>[number]): string[] =>
        techs.map(({ key }: { readonly key: string }): string => key),
    ),
  ];
}

/**
 * Function leadingTechnologies
 *
 * @description
 * Technologies whose keys light up in turn: the main ones, or the first keys of the pad while the owner named only
 * technologies without a logo, which have no key.
 *
 * @param {SiteContentService} content - Content of the active locale.
 *
 * @returns {string[]} Technology keys.
 */
export function leadingTechnologies(content: SiteContentService): string[] {
  const main: string[] = mainTechnologies(content);
  return main.some(hasTechLogo)
    ? main
    : [...new Set<string>(padTechnologies(content).filter(hasTechLogo))].slice(
        0,
        MAIN_TECHNOLOGIES,
      );
}

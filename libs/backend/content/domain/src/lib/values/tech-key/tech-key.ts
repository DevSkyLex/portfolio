import { InvalidValueError } from '@internal/content-domain/lib/errors/domain-error';

/**
 * Constant TECH_KEY
 *
 * @description
 * Pattern of a technology catalogue key, the same as the technologies of an article.
 */
const TECH_KEY: RegExp = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Function assertTechKeys
 *
 * @description
 * Checks a bounded list of distinct technology keys.
 *
 * @param {string} field - Contract path of the list.
 * @param {readonly string[]} techs - Technology keys.
 * @param {number} max - Largest number of keys.
 * @throws {InvalidValueError} Naming `field` for too many, malformed or repeated keys.
 * @returns {void} Completes when the list is valid.
 */
export function assertTechKeys(field: string, techs: readonly string[], max: number): void {
  if (techs.length > max) {
    throw new InvalidValueError(field, `at most ${max} techs`);
  }
  const bad: string | undefined = techs.find((tech: string): boolean => !TECH_KEY.test(tech));
  if (bad !== undefined) {
    throw new InvalidValueError(field, `invalid tech key "${bad}"`);
  }
  if (new Set(techs).size !== techs.length) {
    throw new InvalidValueError(field, 'a tech appears twice');
  }
}

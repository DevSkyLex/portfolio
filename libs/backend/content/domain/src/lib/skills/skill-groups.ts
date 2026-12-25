import { InvalidValueError } from '@internal/content-domain/lib/errors/domain-error';
import type { SkillGroup, SkillTech } from '@internal/content-domain/lib/profile/profile';
import { LocalizedText } from '@internal/content-domain/lib/values/localized-text/localized-text';
import { assertTechKeys } from '@internal/content-domain/lib/values/tech-key/tech-key';
import { textPair, type TextPair } from '@internal/content-domain/lib/values/text-pair/text-pair';

/**
 * Constant SKILL_GROUP_LIMITS
 *
 * @description
 * Bounds of the skill groups: number of groups, longest trimmed name and usage per language,
 * technologies per group; mirrored by `SKILL_GROUP_LIMITS` in the content contracts (D10).
 */
export const SKILL_GROUP_LIMITS = {
  groups: 6,
  domain: 40,
  usage: 160,
  techs: 8,
} as const;

/**
 * Interface SkillGroupDraft
 * @interface SkillGroupDraft
 *
 * @description
 * Unvalidated group of the list received from an administrator.
 */
export interface SkillGroupDraft {
  // #region Properties
  /**
   * Property id
   * @readonly
   *
   * @description
   * Stored group to keep; absent for a new one.
   */
  readonly id?: string | undefined;

  /**
   * Property domain
   * @readonly
   *
   * @description
   * Name of the group in both languages.
   */
  readonly domain: TextPair;

  /**
   * Property usage
   * @readonly
   *
   * @description
   * What the technologies are used for, in both languages.
   */
  readonly usage: TextPair;

  /**
   * Property techs
   * @readonly
   *
   * @description
   * Technology keys in their order.
   */
  readonly techs: readonly string[];
  // #endregion
}

/**
 * Function reviseSkillGroups
 *
 * @description
 * Builds the whole list from a draft, positions following its order. A stored group keeps its
 * identifier; a group without identifier, or with one that is no longer stored, is new and takes the
 * next one. A technology stored in the same group, else in another one, keeps its language.
 *
 * @param {readonly SkillGroup[]} current - Stored groups.
 * @param {readonly SkillGroupDraft[]} drafts - Wanted groups in their order.
 * @param {() => string} nextId - Source of new identifiers.
 * @throws {InvalidValueError} With the contract path (`groups.<index>.<field>`) of the first invalid
 * field.
 * @returns {SkillGroup[]} Validated groups.
 */
export function reviseSkillGroups(
  current: readonly SkillGroup[],
  drafts: readonly SkillGroupDraft[],
  nextId: () => string,
): SkillGroup[] {
  if (drafts.length > SKILL_GROUP_LIMITS.groups) {
    throw new InvalidValueError('groups', `at most ${SKILL_GROUP_LIMITS.groups} groups`);
  }
  const kept: Set<string> = new Set();
  const storedTechs: SkillTech[] = current.flatMap(
    (group: SkillGroup): readonly SkillTech[] => group.techs,
  );
  return drafts.map((draft: SkillGroupDraft, position: number): SkillGroup => {
    const path: string = `groups.${position}`;
    const stored: SkillGroup | undefined = current.find(
      (group: SkillGroup): boolean => group.id === draft.id,
    );
    if (stored !== undefined) {
      if (kept.has(stored.id)) {
        throw new InvalidValueError(`${path}.id`, 'a group appears twice');
      }
      kept.add(stored.id);
    }
    if (draft.techs.length === 0) {
      throw new InvalidValueError(`${path}.techs`, 'at least one tech');
    }
    assertTechKeys(`${path}.techs`, draft.techs, SKILL_GROUP_LIMITS.techs);
    const domain: TextPair = textPair(`${path}.domain`, draft.domain, SKILL_GROUP_LIMITS.domain);
    const usage: TextPair = textPair(`${path}.usage`, draft.usage, SKILL_GROUP_LIMITS.usage);
    return {
      id: stored?.id ?? nextId(),
      domain: LocalizedText.of(`${path}.domain`, domain),
      usage: LocalizedText.of(`${path}.usage`, usage),
      techs: draft.techs.map((key: string): SkillTech => ({
        key,
        language:
          [...(stored?.techs ?? []), ...storedTechs].find(
            (tech: SkillTech): boolean => tech.key === key,
          )?.language ?? null,
      })),
      position,
    };
  });
}

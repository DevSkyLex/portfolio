import type { SkillGroupList } from '@vfortin/content-application';
import type { AdminSkillsDto, SkillsRequest } from '@vfortin/content-contracts';
import type { SkillGroup, SkillGroupDraft, SkillTech } from '@vfortin/content-domain';

/**
 * Function toSkillGroupDrafts
 *
 * @description
 * Maps a validated request to the domain drafts; the field names are the same, so the domain reports
 * its errors under the contract paths (`groups.0.domain.en`).
 *
 * @param {SkillsRequest} body - Contract-validated list.
 * @returns {readonly SkillGroupDraft[]} Domain drafts in their order.
 */
export function toSkillGroupDrafts(body: SkillsRequest): readonly SkillGroupDraft[] {
  return body.groups;
}

/**
 * Function toAdminSkillsDto
 *
 * @description
 * Presents the groups to the administration. A group stored before both languages were required shows
 * its French text in English, as the public site does.
 *
 * @param {SkillGroupList} list - Groups and list version.
 * @returns {AdminSkillsDto} Administration list.
 */
export function toAdminSkillsDto(list: SkillGroupList): AdminSkillsDto {
  return {
    groups: list.groups.map((group: SkillGroup): AdminSkillsDto['groups'][number] => ({
      id: group.id,
      domain: { fr: group.domain.fr, en: group.domain.in('en') },
      usage: { fr: group.usage.fr, en: group.usage.in('en') },
      techs: group.techs.map((tech: SkillTech): string => tech.key),
    })),
    version: list.version,
  };
}

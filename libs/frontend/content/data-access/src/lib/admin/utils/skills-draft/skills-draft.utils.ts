import type { SkillsRequest } from '@vfortin/content-contracts';
import type { AdminSkillGroup } from '@internal/content-web-data-access/lib/admin/models/admin-skill-group/admin-skill-group.interface';
import type { AdminSkills } from '@internal/content-web-data-access/lib/admin/models/admin-skills/admin-skills.interface';
import type { SkillGroupDraft } from '@internal/content-web-data-access/lib/admin/models/skill-group-draft/skill-group-draft.interface';
import type { SkillsDraft } from '@internal/content-web-data-access/lib/admin/models/skills-draft/skills-draft.interface';
import {
  emptyText,
  trimmedText,
} from '@internal/content-web-data-access/lib/admin/utils/bilingual-text/bilingual-text.utils';

/**
 * Function emptySkillGroupDraft
 *
 * @description
 * Draft of a new group: no identifier, no text, no technology.
 *
 * @returns {SkillGroupDraft} Empty draft.
 */
export function emptySkillGroupDraft(): SkillGroupDraft {
  return { id: '', domain: emptyText(), usage: emptyText(), techs: [] };
}

/**
 * Function toSkillsDraft
 *
 * @description
 * Form values of the stored groups.
 *
 * @param {AdminSkills} skills - Stored list.
 *
 * @returns {SkillsDraft} Form values.
 */
export function toSkillsDraft(skills: AdminSkills): SkillsDraft {
  return {
    groups: skills.groups.map((group: AdminSkillGroup): SkillGroupDraft => ({
      id: group.id,
      domain: { ...group.domain },
      usage: { ...group.usage },
      techs: [...group.techs],
    })),
  };
}

/**
 * Function toSkillsRequest
 *
 * @description
 * Request body of a form: trimmed texts and technology keys, no identifier for a new group.
 *
 * @param {SkillsDraft} draft - Form values.
 *
 * @returns {SkillsRequest} Revision request.
 */
export function toSkillsRequest(draft: SkillsDraft): SkillsRequest {
  return {
    groups: draft.groups.map((group: SkillGroupDraft): SkillsRequest['groups'][number] => ({
      ...(group.id === '' ? {} : { id: group.id }),
      domain: trimmedText(group.domain),
      usage: trimmedText(group.usage),
      techs: group.techs.map((tech: string): string => tech.trim()).filter(Boolean),
    })),
  };
}

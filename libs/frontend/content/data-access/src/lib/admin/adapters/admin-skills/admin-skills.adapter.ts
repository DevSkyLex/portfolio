import type { AdminSkillsDto } from '@vfortin/content-contracts';
import type { AdminSkillGroup } from '@internal/content-web-data-access/lib/admin/models/admin-skill-group/admin-skill-group.interface';
import type { AdminSkills } from '@internal/content-web-data-access/lib/admin/models/admin-skills/admin-skills.interface';

/**
 * Function toAdminSkills
 *
 * @description
 * Maps the administration DTO to its view model, keeping the order of the groups.
 *
 * @param {AdminSkillsDto} dto - List received from the API.
 *
 * @returns {AdminSkills} View model.
 */
export function toAdminSkills(dto: AdminSkillsDto): AdminSkills {
  return {
    groups: dto.groups.map((group): AdminSkillGroup => ({
      id: group.id,
      domain: { ...group.domain },
      usage: { ...group.usage },
      techs: [...group.techs],
    })),
    version: dto.version,
  };
}
